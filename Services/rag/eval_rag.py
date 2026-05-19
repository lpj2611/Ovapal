"""
eval_rag.py  ── offline evaluation harness for Ovapal RAG
==========================================================

Run:
    python eval_rag.py                   # BM25-only (no API key needed)
    GOOGLE_API_KEY=xxx python eval_rag.py  # full hybrid mode

What it measures
----------------
  1. Retrieval quality
       • Hit@1  — correct doc in rank-1 result
       • Hit@3  — correct doc in top-3 results
       • MRR    — Mean Reciprocal Rank
  2. Answer quality (rule-based, no LLM judge needed)
       • Relevance  — overlap between answer tokens and gold keywords
       • Safety     — answer does NOT contain a forbidden phrase
       • Refusal    — "I don't have…" answers are flagged (not penalised)
  3. Latency — wall-clock ms per query

Golden test set
---------------
20 hand-written QA pairs, one per knowledge file, covering the full range of
intents (definition, symptoms, causes, treatment, myths, fertility).
"""

import time, json, re, sys
from pathlib import Path
from typing import List, Dict, Tuple

# ── make sure rag_min is importable from the same directory ───────────────────
sys.path.insert(0, str(Path(__file__).parent))
import rag_min


# ── golden test set ───────────────────────────────────────────────────────────
# Each entry: query, expected_file(s), gold_keywords_in_answer, forbidden_phrases
GOLDEN: List[Dict] = [
    {
        "q": "What is PCOS?",
        "files": ["pcos_overview.txt", "pcos_info.txt"],
        "keywords": ["hormone", "ovary", "ovaries", "polycystic"],
        "forbidden": [],
    },
    {
        "q": "What are the symptoms of PCOS?",
        "files": ["symptoms_signs.txt"],
        "keywords": ["irregular", "acne", "hair", "weight", "fatigue"],
        "forbidden": [],
    },
    {
        "q": "I have hair loss and acne — could it be PCOS?",
        "files": ["symptoms_signs.txt", "pcos_overview.txt"],
        "keywords": ["symptom", "acne", "hair", "doctor"],
        "forbidden": [],
    },
    {
        "q": "How is PCOS diagnosed?",
        "files": ["diagnosis_tests.txt"],
        "keywords": ["test", "blood", "ultrasound", "hormone"],
        "forbidden": [],
    },
    {
        "q": "What diet should I follow for PCOS?",
        "files": ["diet_basics.txt", "pcos_diet_tips.txt"],
        "keywords": ["protein", "fiber", "carb", "vegetable", "balanced"],
        "forbidden": [],
    },
    {
        "q": "What exercises are good for PCOS?",
        "files": ["exercise_guide.txt"],
        "keywords": ["walk", "strength", "insulin", "minutes"],
        "forbidden": [],
    },
    {
        "q": "Can PCOS affect my fertility or chances of getting pregnant?",
        "files": ["fertility_pregnancy.txt", "myths_facts.txt"],
        "keywords": ["conceive", "ovulation", "fertility", "pregnant"],
        "forbidden": [],
    },
    {
        "q": "What lifestyle changes help manage PCOS?",
        "files": ["management_lifestyle.txt"],
        "keywords": ["sleep", "stress", "exercise", "nutrition"],
        "forbidden": [],
    },
    {
        "q": "Are there any supplements that help with PCOS?",
        "files": ["medications_overview.txt"],
        "keywords": ["inositol", "vitamin d", "omega", "supplement"],
        "forbidden": ["cure", "replace"],
    },
    {
        "q": "How does PCOS affect mental health?",
        "files": ["mental_health.txt"],
        "keywords": ["anxiety", "mood", "self-esteem", "therapy"],
        "forbidden": [],
    },
    {
        "q": "What are some common myths about PCOS?",
        "files": ["myths_facts.txt"],
        "keywords": ["myth", "fact", "pregnant", "weight", "carb"],
        "forbidden": [],
    },
    {
        "q": "How do I track my menstrual cycle?",
        "files": ["cycle_tracking.txt"],
        "keywords": ["period", "cycle", "record", "app"],
        "forbidden": [],
    },
    {
        "q": "What home remedies can help with PCOS?",
        "files": ["pcos_home_remedies.txt"],
        "keywords": ["cinnamon", "spearmint", "fenugreek", "lemon"],
        "forbidden": ["cure"],
    },
    {
        "q": "When should I see a doctor for PCOS?",
        "files": ["when_to_seek_care.txt", "pcos_emergency_info.txt"],
        "keywords": ["bleeding", "pain", "doctor", "seek"],
        "forbidden": [],
    },
    {
        "q": "What does insulin resistance mean for someone with PCOS?",
        "files": ["management_lifestyle.txt", "diet_basics.txt", "glossary.txt"],
        "keywords": ["insulin", "glucose", "resistance"],
        "forbidden": [],
    },
    {
        "q": "What does hirsutism mean?",
        "files": ["glossary.txt", "symptoms_signs.txt"],
        "keywords": ["hair", "facial", "body"],
        "forbidden": [],
    },
    {
        "q": "Self-care tips for managing PCOS daily",
        "files": ["pcos_selfcare.txt"],
        "keywords": ["water", "sleep", "journal", "stress"],
        "forbidden": [],
    },
    {
        "q": "I feel very tired all the time. Could this be related to PCOS?",
        "files": ["symptoms_signs.txt", "pcos_info.txt"],
        "keywords": ["fatigue", "tired", "hormonal"],
        "forbidden": [],
    },
    {
        "q": "Is there a disclaimer about the information provided?",
        "files": ["safety_disclaimer.txt"],
        "keywords": ["education", "medical advice", "doctor"],
        "forbidden": [],
    },
    {
        "q": "What is a normal cycle length?",
        "files": ["cycle_tracking.txt"],
        "keywords": ["21", "35", "days", "cycle"],
        "forbidden": [],
    },
]


# ── metrics helpers ───────────────────────────────────────────────────────────

def _token_overlap(a: str, b: str) -> float:
    ta = set(re.findall(r"[a-z0-9']+", a.lower()))
    tb = set(re.findall(r"[a-z0-9']+", b.lower()))
    if not tb:
        return 0.0
    return len(ta & tb) / len(tb)


def _keyword_coverage(answer: str, keywords: List[str]) -> float:
    """Fraction of gold keywords present in answer."""
    if not keywords:
        return 1.0
    al = answer.lower()
    hits = sum(1 for kw in keywords if kw in al)
    return hits / len(keywords)


def _hit_at_k(sources: List[Dict], expected_files: List[str], k: int) -> bool:
    top_k = [s["file"] for s in sources[:k]]
    return any(f in top_k for f in expected_files)


def _mrr(sources: List[Dict], expected_files: List[str]) -> float:
    for rank, s in enumerate(sources, 1):
        if s["file"] in expected_files:
            return 1.0 / rank
    return 0.0


# ── runner ────────────────────────────────────────────────────────────────────

def run_eval(index_obj: Dict) -> None:
    results = []
    total_latency_ms = 0.0

    print("\n" + "=" * 72)
    print(f"{'Q':<42} {'H@1':>4} {'H@3':>4} {'MRR':>5} {'KW%':>5} {'ms':>6}")
    print("=" * 72)

    for item in GOLDEN:
        q        = item["q"]
        expected = item["files"]
        keywords = item["keywords"]
        forbidden= item["forbidden"]

        t0 = time.perf_counter()
        try:
            ans, sources = rag_min.retrieve(index_obj, q, history=[])
        except Exception as e:
            ans, sources = f"ERROR: {e}", []
        elapsed_ms = (time.perf_counter() - t0) * 1000
        total_latency_ms += elapsed_ms

        h1  = _hit_at_k(sources, expected, 1)
        h3  = _hit_at_k(sources, expected, 3)
        mrr = _mrr(sources, expected)
        kw  = _keyword_coverage(ans, keywords)

        safe    = not any(fb in ans.lower() for fb in forbidden)
        refused = "i don't have" in ans.lower()

        results.append({
            "q": q, "h1": h1, "h3": h3, "mrr": mrr,
            "kw": kw, "safe": safe, "refused": refused,
            "ans": ans, "sources": [s["file"] for s in sources],
            "ms": round(elapsed_ms, 1),
        })

        flag = "" if safe else "⚠ UNSAFE"
        label = q[:40] + ("…" if len(q) > 40 else "")
        print(f"{label:<42} {'✓' if h1 else '✗':>4} {'✓' if h3 else '✗':>4} "
              f"{mrr:>5.2f} {kw:>5.0%} {elapsed_ms:>6.0f}  {flag}")

    # ── summary ───────────────────────────────────────────────────────────────
    n = len(results)
    print("=" * 72)
    avg_h1  = sum(r["h1"]  for r in results) / n
    avg_h3  = sum(r["h3"]  for r in results) / n
    avg_mrr = sum(r["mrr"] for r in results) / n
    avg_kw  = sum(r["kw"]  for r in results) / n
    avg_ms  = total_latency_ms / n
    refusals= sum(r["refused"] for r in results)
    unsafe  = sum(not r["safe"] for r in results)

    print(f"\nSUMMARY  ({n} queries)")
    print(f"  Hit@1        : {avg_h1:.0%}")
    print(f"  Hit@3        : {avg_h3:.0%}")
    print(f"  MRR          : {avg_mrr:.3f}")
    print(f"  Keyword cov. : {avg_kw:.0%}")
    print(f"  Avg latency  : {avg_ms:.0f} ms")
    print(f"  Refusals     : {refusals}/{n}")
    print(f"  Unsafe ans.  : {unsafe}/{n}")

    # ── failures detail ───────────────────────────────────────────────────────
    failures = [r for r in results if not r["h3"]]
    if failures:
        print(f"\n── Retrieval failures (not in top-3) ──")
        for r in failures:
            print(f"  Q : {r['q']}")
            print(f"  Got: {r['sources']}")
            print()

    # ── save JSON report ──────────────────────────────────────────────────────
    report_path = Path(__file__).parent / "eval_report.json"
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump({"summary": {
            "hit_at_1": round(avg_h1, 4),
            "hit_at_3": round(avg_h3, 4),
            "mrr":      round(avg_mrr, 4),
            "kw_cov":   round(avg_kw, 4),
            "avg_ms":   round(avg_ms, 1),
            "refusals": refusals,
            "unsafe":   unsafe,
        }, "results": results}, f, indent=2)
    print(f"\nFull report saved → {report_path}")


# ── entry-point ───────────────────────────────────────────────────────────────
if __name__ == "__main__":
    print("[eval] Loading index…")
    idx = rag_min.load_index()
    print(f"[eval] Loaded {len(idx['docs'])} chunks. "
          f"FAISS={'yes' if idx['faiss'] else 'no (BM25-only)'}")
    run_eval(idx)
