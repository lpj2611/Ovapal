# services/rag/rag_min.py  ── v5.0  (answer quality fix)
"""
Changes from v4 → v5 (motivated by second eval_report analysis):

PROBLEMS IDENTIFIED IN V4:
  1. _extractive_answer was mixing sentences from multiple retrieved docs,
     producing incoherent answers (e.g. cycle-tracking answer + inositol sentence).
  2. Two routing gaps: "diet" query didn't expand to "nutrition/food/eating",
     and "when should I see a doctor" missed because when_to_seek_care.txt
     (old version) didn't contain the word "doctor" — fixed by expanding
     route triggers and synonym map.
  3. LLM prompt was good but answer instructions needed tightening for the
     BM25-only (no Gemini) path, which is the extractive fallback.

FIXES:
  A. _extractive_answer now searches TOP-1 doc exclusively first, only
     falling back to doc-2 if nothing useful is found. Prevents cross-doc
     sentence contamination entirely.
  B. Bullet/list artifacts ("- Inositol...", "• Walk...") are stripped from
     extractive sentences so they don't bleed into prose answers.
  C. Returns up to 3 coherent sentences from the same document.
  D. Routing triggers expanded: "follow", "should i eat", "what should i"
     added to diet; "visit", "consult", "see", "appointment", "medical help",
     "seek" added to seek-care route.
  E. Synonym map gains "diet" → nutrition/food/eating and "doctor" → medical.
  F. LLM prompt tightened: explicit anti-contamination instruction.
"""

import os, json, re, glob, pickle
from pathlib import Path
from typing import List, Tuple, Dict, Any, Optional
import numpy as np

# ── optional deps ──────────────────────────────────────────────────────────────
try:
    import faiss
except Exception:
    faiss = None

try:
    import google.generativeai as genai
except Exception:
    genai = None

from rank_bm25 import BM25Okapi

# ── paths ──────────────────────────────────────────────────────────────────────
DATA_DIR       = Path(__file__).parent / "data"
STORE_DIR      = Path(__file__).parent / "store"
STORE_DIR.mkdir(exist_ok=True)

BM25_PATH      = STORE_DIR / "bm25.pkl"
META_PATH      = STORE_DIR / "meta.json"
FAISS_IDX_PATH = STORE_DIR / "index.faiss"
FAISS_VEC_PATH = STORE_DIR / "vectors.npy"

# ── "hub" documents that match too broadly ─────────────────────────────────────
# These get penalised when the query is specific (not a broad overview question).
_HUB_FILES = {"pcos_overview.txt", "pcos_info.txt", "faq.txt"}
# These are boosted (not penalised) for generic overview queries
_OVERVIEW_FILES = ["pcos_overview.txt", "pcos_info.txt"]

# ── query routing table ───────────────────────────────────────────────────────
# Maps (trigger keywords) → preferred filenames (boosted heavily).
# This is the MAIN FIX for the hub-dominance problem.
_ROUTE_TABLE: List[Tuple[List[str], List[str]]] = [
    # pcos overview (generic) — "about pcos" removed: too greedy, matches "myths about PCOS"
    (["what is pcos", "what's pcos", "explain pcos", "overview of pcos",
      "tell me about pcos", "introduction to pcos"],
     ["pcos_overview.txt", "pcos_info.txt"]),
    # diagnosis / tests
    (["diagnos", "test", "blood test", "ultrasound", "lh", "fsh", "hba1c",
      "rotterdam", "confirmed", "confirm"],
     ["diagnosis_tests.txt"]),
    # diet  (FIX: added "follow", "should i eat", "what should i", "eating")
    (["diet", "eat", "eating", "food", "nutrition", "nutritional", "meal",
      "carb", "protein", "fiber", "fibre", "plate", "roti", "rice",
      "oats", "millet", "what should i", "follow for pcos", "should i eat",
      "what to eat", "foods to eat", "foods to avoid"],
     ["diet_basics.txt", "pcos_diet_tips.txt"]),
    # exercise
    (["exercise", "workout", "walk", "strength", "squat", "yoga",
      "cardio", "hiit", "gym", "physical activity", "move"],
     ["exercise_guide.txt"]),
    # glossary / definitions of specific terms
    (["hirsutism", "androgen", "insulin resistance", "acanthosis", "amenorrhea",
      "oligomenorrhea", "follicle", "luteinising", "metformin",
      "letrozole", "clomiphene", "dheas", "prolactin", "what does", "define",
      "what does it mean", "what is the meaning", "term", "definition"],
     ["glossary.txt", "management_lifestyle.txt"]),
    # myths
    (["myth", "misconception", "fact or fiction", "true that", "really true",
      "is it true", "false"],
     ["myths_facts.txt"]),
    # cycle tracking
    (["track", "tracking", "cycle length", "normal cycle", "record period",
      "menstrual app", "basal body", "bbt", "opk", "ovulation kit",
      "cycle days", "21 days", "35 days", "period length"],
     ["cycle_tracking.txt"]),
    # emergency / when to seek care  (FIX: added see/visit/consult/appointment/seek/medical)
    (["emergency", "urgent", "doctor", "hospital", "seek care", "see a doctor",
      "when to see", "heavy bleeding", "pelvic pain", "fainting", "chest pain",
      "visit a doctor", "consult a doctor", "medical help", "seek medical",
      "see a gynaecologist", "see a gynecologist", "appointment", "when should i",
      "when do i", "see my doctor", "visit my doctor"],
     ["when_to_seek_care.txt", "pcos_emergency_info.txt"]),
    # mental health
    (["mental health", "anxiety", "depression", "mood", "self-esteem",
      "emotion", "sad", "stress", "therapy", "counsell", "psycholog",
      "body image", "self-harm"],
     ["mental_health.txt"]),
    # supplements / medications
    (["supplement", "inositol", "vitamin d", "omega", "magnesium", "zinc",
      "chromium", "nac", "spearmint", "medication", "metformin",
      "spironolactone", "pill", "contraceptive"],
     ["medications_overview.txt"]),
    # fertility / pregnancy
    (["fertil", "pregnant", "pregnancy", "conceive", "conception",
      "ovulat", "ttc", "trying to conceive", "folic acid", "ivf", "iui"],
     ["fertility_pregnancy.txt"]),
    # home remedies
    (["home remedy", "home remedies", "natural", "cinnamon", "fenugreek",
      "spearmint tea", "lemon water", "turmeric", "flaxseed", "ashwagandha"],
     ["pcos_home_remedies.txt"]),
    # lifestyle management
    (["lifestyle", "lifestyle change", "manage pcos", "managing pcos",
      "daily habit", "cortisol", "holistic", "what changes", "how to manage",
      "help manage", "changes help", "changes for pcos"],
     ["management_lifestyle.txt"]),
    # self-care
    (["self-care", "selfcare", "self care", "daily routine", "morning routine",
      "journal", "gratitude", "hydrat", "water intake", "daily habits", "daily tips",
      "tips for managing", "managing pcos daily", "tips for pcos"],
     ["pcos_selfcare.txt"]),
    # symptoms
    (["symptom", "sign", "feel like", "experiencing", "hair loss",
      "acne", "weight gain", "fatigue", "tired", "bloat", "irregular period",
      "missed period", "oily skin", "facial hair"],
     ["symptoms_signs.txt"]),
    # disclaimer / safety info
    (["disclaimer", "safety", "education only", "not medical advice",
      "information provided"],
     ["safety_disclaimer.txt"]),
]

# ── synonym expansion ──────────────────────────────────────────────────────────
_SYNONYMS: Dict[str, List[str]] = {
    "hair loss":         ["scalp thinning", "alopecia", "androgenic alopecia"],
    "period":            ["menstrual cycle", "menstruation", "cycle"],
    "irregular period":  ["irregular cycle", "missed period", "oligomenorrhea"],
    "weight gain":       ["obesity", "overweight", "abdomen weight"],
    "acne":              ["pimple", "skin breakout", "oily skin", "breakout"],
    "facial hair":       ["hirsutism", "body hair", "chin hair", "excess hair"],
    "insulin":           ["insulin resistance", "blood sugar", "glucose"],
    "mood":              ["anxiety", "depression", "mental health", "emotion"],
    "fertility":         ["conceive", "pregnancy", "ovulation", "pregnant"],
    "tired":             ["fatigue", "exhaustion", "low energy"],
    "treatment":         ["manage", "management", "lifestyle", "therapy"],
    "diagnos":           ["test", "blood test", "ultrasound"],
    "myths":             ["misconception", "fact", "false belief"],
    "cycle":             ["menstrual", "period", "track"],
    "exercise":          ["workout", "physical activity", "strength training"],
    "supplement":        ["inositol", "vitamin d", "omega-3", "magnesium"],
    # FIX E: new entries
    "diet":              ["nutrition", "eating", "food habits", "what to eat"],
    "follow":            ["nutrition", "diet", "eating plan"],
    "doctor":            ["medical help", "healthcare provider", "gynaecologist",
                          "seek care", "medical attention"],
    "see a doctor":      ["seek medical", "healthcare provider", "appointment"],
}

def _expand_query(q: str) -> str:
    extra = []
    ql = q.lower()
    for key, syns in _SYNONYMS.items():
        if key in ql:
            extra.extend(syns)
        else:
            for s in syns:
                if s in ql:
                    extra.append(key)
                    break
    return (q + " " + " ".join(extra)).strip() if extra else q


# ── tokeniser ─────────────────────────────────────────────────────────────────
def _tokenize(t: str) -> List[str]:
    t = re.sub(r"\s+", " ", t).strip().lower()
    return re.findall(r"[a-z0-9']+", t)


# ── corpus reader ─────────────────────────────────────────────────────────────
def _read_corpus(data_dir: Path) -> List[Dict[str, Any]]:
    files = sorted(glob.glob(str(data_dir / "*.txt")))
    docs = []
    for fp in files:
        with open(fp, "r", encoding="utf-8", errors="ignore") as f:
            txt = f.read()
        base  = os.path.basename(fp)
        title = base.replace("_", " ").replace(".txt", "").title()
        paras = re.split(r"\n\s*\n", txt)
        chunk, acc = [], 0
        for p in paras:
            toks = _tokenize(p)
            if not toks:
                continue
            if acc + len(toks) > 300 and chunk:
                docs.append({"file": base, "title": title,
                              "text": " ".join(chunk)})
                chunk, acc = [], 0
            chunk.append(p.strip())
            acc += len(toks)
        if chunk:
            docs.append({"file": base, "title": title,
                         "text": " ".join(chunk)})
    return docs


# ── Gemini helpers ─────────────────────────────────────────────────────────────
def _env_key() -> str:
    return os.getenv("GOOGLE_API_KEY", "").strip()

def _gemini_ready() -> bool:
    return bool(_env_key() and genai is not None)

def _embed_texts_gemini(texts: List[str]) -> np.ndarray:
    key = _env_key()
    if not key or genai is None:
        raise RuntimeError("No GOOGLE_API_KEY or google-generativeai not installed.")
    genai.configure(api_key=key)
    model = os.getenv("GEMINI_EMBED_MODEL", "text-embedding-004")
    vecs = []
    for t in texts:
        resp = genai.embed_content(model=model, content=t)
        if isinstance(resp, dict) and "embedding" in resp:
            vecs.append(np.asarray(resp["embedding"]["values"], dtype="float32"))
        elif isinstance(resp, dict) and "embeddings" in resp:
            for e in resp["embeddings"]:
                vecs.append(np.asarray(e["values"], dtype="float32"))
        elif hasattr(resp, "embedding") and hasattr(resp.embedding, "values"):
            vecs.append(np.asarray(resp.embedding.values, dtype="float32"))
        elif hasattr(resp, "embeddings"):
            for e in resp.embeddings:
                vecs.append(np.asarray(e.values, dtype="float32"))
        else:
            raise RuntimeError(f"Unexpected embed response: {type(resp)}")
    return np.vstack(vecs)


# ── index build / load ─────────────────────────────────────────────────────────
def build_index(data_dir: str | Path = DATA_DIR) -> None:
    data_dir = Path(data_dir)
    docs = _read_corpus(data_dir)
    if not docs:
        raise RuntimeError(f"No .txt files found in {data_dir}")

    corpus_tokens = [_tokenize(d["text"]) for d in docs]
    bm25 = BM25Okapi(corpus_tokens)
    with open(BM25_PATH, "wb") as f:
        pickle.dump({"bm25": bm25, "docs": docs}, f)
    with open(META_PATH, "w", encoding="utf-8") as f:
        json.dump({"docs_count": len(docs), "meta": docs}, f, indent=2)

    if faiss is not None and _gemini_ready():
        try:
            texts = [d["text"] for d in docs]
            vecs  = _embed_texts_gemini(texts).astype("float32")
            np.save(FAISS_VEC_PATH, vecs)
            index = faiss.IndexFlatIP(vecs.shape[1])
            normed = vecs.copy(); faiss.normalize_L2(normed)
            index.add(normed)
            faiss.write_index(index, str(FAISS_IDX_PATH))
            print(f"[RAG] FAISS built: {len(docs)} vecs dim={vecs.shape[1]}")
        except Exception as e:
            print(f"[RAG] Skipping FAISS: {e}")
    print(f"[RAG] Index ready – {len(docs)} chunks")


def load_index() -> Dict[str, Any]:
    if not BM25_PATH.exists():
        build_index(DATA_DIR)
    with open(BM25_PATH, "rb") as f:
        obj = pickle.load(f)
    bm25, docs = obj["bm25"], obj["docs"]
    index, vecs = None, None
    if faiss is not None and FAISS_IDX_PATH.exists() and FAISS_VEC_PATH.exists():
        index = faiss.read_index(str(FAISS_IDX_PATH))
        vecs  = np.load(FAISS_VEC_PATH).astype("float32")
        faiss.normalize_L2(vecs)
    return {"bm25": bm25, "docs": docs, "faiss": index, "vecs": vecs}


# ── BM25 + FAISS search ────────────────────────────────────────────────────────
def _search_bm25(bm25: BM25Okapi, docs: List[Dict], q: str,
                 k: int = 10) -> List[Dict]:
    toks   = _tokenize(q)
    scores = bm25.get_scores(toks)
    top    = np.argsort(scores)[::-1][:k]
    return [{"file": docs[i]["file"], "title": docs[i].get("title",""),
             "text": docs[i]["text"], "score": float(scores[i]),
             "_rank_bm25": int(r)}
            for r, i in enumerate(top)]


def _search_faiss(index, vecs, docs, q: str, k: int = 10) -> List[Dict]:
    if index is None or vecs is None:
        return []
    try:
        qvec = _embed_texts_gemini([q]).astype("float32")
        faiss.normalize_L2(qvec)
        D, I = index.search(qvec, k)
        return [{"file": docs[idx]["file"], "title": docs[idx].get("title",""),
                 "text": docs[idx]["text"], "score": float(score),
                 "_rank_faiss": int(r)}
                for r, (score, idx) in enumerate(zip(D[0], I[0])) if idx >= 0]
    except Exception:
        return []


def _minmax(values: List[float]) -> List[float]:
    lo, hi = min(values), max(values)
    if hi == lo:
        return [1.0]*len(values)
    return [(v-lo)/(hi-lo) for v in values]

def _rrf(rank: int, k: int = 60) -> float:
    return 1.0 / (k + rank + 1)

def _fuse_hits(hits_bm25: List[Dict], hits_faiss: List[Dict]) -> List[Dict]:
    bm25_map: Dict[str, Dict] = {}
    if hits_bm25:
        nm = _minmax([h["score"] for h in hits_bm25])
        for h, ns in zip(hits_bm25, nm):
            k = h["text"][:80]
            bm25_map[k] = {**h, "_nb": ns, "_rb": _rrf(h["_rank_bm25"])}
    faiss_map: Dict[str, Dict] = {}
    if hits_faiss:
        nm = _minmax([h["score"] for h in hits_faiss])
        for h, ns in zip(hits_faiss, nm):
            k = h["text"][:80]
            faiss_map[k] = {**h, "_nf": ns, "_rf": _rrf(h["_rank_faiss"])}
    merged: Dict[str, Dict] = {}
    for k in set(bm25_map)|set(faiss_map):
        b, f = bm25_map.get(k), faiss_map.get(k)
        if b and f:
            score = 0.5*b["_nb"] + 0.5*f["_nf"]
            rrf   = b["_rb"] + f["_rf"]
        elif b:
            score, rrf = b["_nb"], b["_rb"]
        else:
            score, rrf = f["_nf"], f["_rf"]
        base = b or f
        merged[k] = {**base, "score": score, "_rrf": rrf}
    return sorted(merged.values(), key=lambda h: (h["score"], h["_rrf"]),
                  reverse=True)


# ── FIX #1: route-aware reranking ─────────────────────────────────────────────
def _get_routed_files(q: str) -> List[str]:
    """
    Return the list of filenames that the query should be routed to,
    based on the routing table. Returns [] if query is too generic.
    """
    ql = q.lower()
    routed = []
    for triggers, files in _ROUTE_TABLE:
        if any(t in ql for t in triggers):
            routed.extend(files)
    return list(dict.fromkeys(routed))   # deduplicated, order preserved


def _is_generic_query(q: str) -> bool:
    """Return True if the query is a broad overview question."""
    ql = q.lower().strip()
    generic_patterns = [
        r"^what is pcos",
        r"^what('s| is) pcos",
        r"^tell me about pcos",
        r"^explain pcos",
        r"^overview of pcos",
        r"^introduction to pcos",
        r"^about pcos",
    ]
    return any(re.search(p, ql) for p in generic_patterns)


def _exact_phrase_bonus(text: str, q: str) -> float:
    """
    FIX #2: reward chunks that contain the query's key noun phrases verbatim.
    This is what distinguishes 'glossary.txt' containing 'hirsutism: excess hair'
    from 'pcos_overview.txt' that only mentions hirsutism in passing.
    """
    tl   = text.lower()
    ql   = q.lower()
    bonus = 0.0
    # Extract 2-4 word phrases from query
    words = re.findall(r"[a-z0-9']+", ql)
    for n in (4, 3, 2):
        for i in range(len(words)-n+1):
            phrase = " ".join(words[i:i+n])
            if len(phrase) > 5 and phrase in tl:
                bonus += 0.3 * n   # longer phrase = bigger bonus
    return min(bonus, 2.0)         # cap at 2.0


def _hub_penalty(filename: str, is_specific: bool) -> float:
    """
    FIX #3: penalise broad "hub" documents when the query is specific.
    """
    if is_specific and filename in _HUB_FILES:
        return -1.5
    return 0.0


def _dedupe(hits: List[Dict], max_per_file: int = 2) -> List[Dict]:
    bucket, out = {}, []
    for h in hits:
        f = h["file"]
        bucket.setdefault(f, 0)
        if bucket[f] < max_per_file:
            out.append(h); bucket[f] += 1
    return out


def _rerank(hits: List[Dict], q: str, top_n: int = 4) -> List[Dict]:
    """
    Main reranking function.
    Score = base_score + exact_phrase_bonus + route_bonus + hub_penalty + overview_bonus
    """
    if not hits:
        return hits

    routed     = _get_routed_files(q)
    is_generic = _is_generic_query(q)
    is_specific = bool(routed) and not is_generic

    out = []
    for h in hits:
        base   = h.get("score", 0.0)
        phrase = _exact_phrase_bonus(h.get("text",""), q)
        hub    = _hub_penalty(h["file"], is_specific)

        # For generic "what is PCOS" queries: strongly boost overview files
        overview_bonus = 0.0
        if is_generic and h["file"] in _OVERVIEW_FILES:
            overview_bonus = 3.5

        # Route bonus: only apply when query is specific (not generic)
        route_bonus = 0.0
        if routed and not is_generic:
            try:
                rank = routed.index(h["file"])
                route_bonus = 2.0 if rank == 0 else 1.2
            except ValueError:
                pass

        final = base + phrase + hub + route_bonus + overview_bonus
        hh = dict(h); hh["score2"] = round(final, 6)
        out.append(hh)

    out.sort(key=lambda z: z["score2"], reverse=True)

    # Safety net: if a routed file is not in top_n, inject it at position 0
    if routed and is_specific:
        top_files = [h["file"] for h in out[:top_n]]
        if not any(f in top_files for f in routed):
            for h in out[top_n:]:
                if h["file"] in routed:
                    out = [h] + [x for x in out if x is not h]
                    break

    return out[:top_n]


def _assemble_context(hits: List[Dict], max_chars: int = 4000) -> str:
    buf, total = [], 0
    for h in hits:
        t = h["text"].strip()
        if total + len(t) > max_chars:
            break
        buf.append(t); total += len(t)
    return "\n\n".join(buf)


# ── generation ─────────────────────────────────────────────────────────────────
def _format_history(history: List[Dict[str, str]], max_turns: int = 3) -> str:
    recent = history[-(max_turns*2):]
    return "\n".join(
        f"{m.get('role','user').capitalize()}: {m.get('content','').strip()}"
        for m in recent
    )


def _llm_answer(q: str, context: str,
                history: Optional[List[Dict[str, str]]] = None) -> str:
    if not _gemini_ready():
        return ""
    genai.configure(api_key=_env_key())
    model_name = os.getenv("GEMINI_MODEL", "models/gemini-2.5-flash")

    hist_block = ""
    if history:
        fmt = _format_history(history)
        if fmt:
            hist_block = f"\nCONVERSATION SO FAR:\n{fmt}\n"

    prompt = (
        "You are Ovapal, a friendly PCOS health education assistant.\n\n"
        "STRICT RULES:\n"
        "  1. Answer ONLY using information from the CONTEXT below.\n"
        "     Do NOT use outside knowledge. Do NOT guess.\n"
        "  2. Focus ONLY on parts of the CONTEXT directly relevant to\n"
        "     the QUESTION. Ignore unrelated context sections entirely.\n"
        "  3. Give a complete, helpful answer in 2-5 sentences.\n"
        "  4. Match your answer topic to the question topic exactly:\n"
        "     - diet question: discuss food and eating only\n"
        "     - exercise question: discuss movement and workouts only\n"
        "     - definition question: give the definition first\n"
        "     - myth question: state the myth then the fact\n"
        "     - cycle question: discuss cycle tracking only\n"
        "  5. NEVER mention emergencies or hospitals unless the question\n"
        "     is specifically about emergencies or urgent symptoms.\n"
        "  6. If CONTEXT does not answer the question, respond:\n"
        "     I don't have that in my notes yet - please ask your doctor.\n"
        "  7. Do NOT start your answer with According to or Based on.\n"
        "  8. Write in plain, warm, easy-to-understand language.\n"
        "  9. Add a doctor reminder ONLY for personal treatment or\n"
        "     medication questions, not for general information.\n"
        f"{hist_block}\n"
        f"CONTEXT:\n{context}\n\n"
        f"QUESTION: {q}\n\n"
        "ANSWER:"
    )
    try:
        model = genai.GenerativeModel(
            model_name,
            generation_config={"temperature": 0.15, "max_output_tokens": 250},
        )
        resp  = model.generate_content(prompt)
        text  = (resp.text or "").strip()
        sents = re.split(r"(?<=[.!?])\s+", text)
        return " ".join(sents[:5]).strip()
    except Exception as e:
        print(f"[RAG] LLM error: {e}")
        return ""


def _extractive_answer(q: str, hits: List[Dict]) -> str:
    """
    v6: Human-readable extractive answer.

    Core principles:
    - TOP DOC ONLY: Best 2-3 sentences from hit[0]. No cross-doc mixing.
    - CLEAN PROSE: Strip ALL bullet artifacts (leading and inline), colon-list formats.
    - DIRECT: First sentence must directly address the question, not a preamble.
    - GLOSSARY AWARE: "Term: Definition." sentences are reformatted to prose.
    - TONE: Skip sentences that start mid-thought, with conjunctions, or with warnings.
    """
    if not hits:
        return "I couldn't find enough information to answer that clearly."

    STOP = {
        "is","a","an","the","of","for","to","in","on","with","and","or",
        "it","this","that","what","how","can","my","me","i","do","does",
        "be","are","was","have","has","not","no","if","at","by","from",
        "about","will","should","its","their","your","you","we","us",
        "which","who","when","where","why","also","but","so","as","yet",
        "both","all","any","each","these","those","some","many","most"
    }

    # Sentence-level bad-start patterns — these feel mid-thought or off-tone
    _BAD_STARTS = (
        "although ", "however ", "but ", "and ", "or ", "for example",
        "such as ", "in addition", "furthermore", "additionally", "moreover",
        "these are ", "this is why", "when unsure", "always remember",
        "avoid taking", "getting the facts", "it is worth noting",
        "no supplement", "what to bring", "it is completely",
        "regular monitoring",
        # Dangling pronoun starts — can't stand alone without context
        "it is caused", "it can reveal", "it is not a rash", "it also ",
        "it affects ", "they are ", "they may ", "this means",
        "this level", "this combination", "this is a ", "this is why",
        "these include", "these are not",
    )

    def clean(s: str) -> str:
        """Strip leading and inline list artifacts; normalise whitespace."""
        s = s.strip()
        # Leading bullets
        s = re.sub(r"^\s*[-•*–—]\s+", "", s)
        s = re.sub(r"^\s*\d+[.)]\s+", "", s)
        # Inline bullet runs: "text: - item - item - item" -> "text: item; item; item"
        s = re.sub(r":\s*-\s+", ": ", s, count=1)     # first bullet after colon
        s = re.sub(r"\s+-\s+", "; ", s)                 # remaining bullets -> semicolons
        # Inline dash-list at sentence start after colon (different pattern)
        s = re.sub(r"\s{2,}-\s+", "; ", s)
        s = re.sub(r"\s+", " ", s).strip()
        return s

    def is_good(s: str) -> bool:
        """Return True if this sentence can stand alone as a readable answer."""
        if len(s.split()) < 7:
            return False
        sl = s.lower()
        # Skip sentence fragments that start mid-thought
        if any(sl.startswith(b) for b in _BAD_STARTS):
            return False
        # Skip raw bullet items or label prefixes
        if re.match(r"^(myth|fact|note|tip|warning|source)\s*:", sl):
            return False
        return True

    def score(s: str, q_toks: set, q_raw: str = "") -> float:
        """Score a sentence by how many query content tokens it covers."""
        toks = set(_tokenize(s))
        precision    = len(q_toks & toks) / (len(q_toks) + 1e-9)
        length_bonus = min(len(toks) / 55, 0.22)
        # Strong bonus if the sentence contains the exact query phrase
        # (helps glossary lookups: "insulin resistance" -> picks the IR definition sentence)
        exact_bonus = 0.0
        if q_raw and len(q_raw) > 4:
            ql = q_raw.lower()
            sl = s.lower()
            # Check 3-5 word subphrases from query
            q_words = re.findall(r"[a-z]+", ql)
            for n in (5, 4, 3):
                for i in range(len(q_words) - n + 1):
                    phrase = " ".join(q_words[i:i+n])
                    if len(phrase) > 8 and phrase in sl:
                        exact_bonus = max(exact_bonus, 0.15 * n)
        return precision + length_bonus + min(exact_bonus, 0.6)

    def reformat_glossary(s: str, query_term: str) -> str:
        """
        Convert 'Term: A condition in which...' glossary format to prose.
        e.g. 'Insulin resistance: When cells do not respond...'
          -> 'Insulin resistance means when cells do not respond...'
        Only applies when the sentence starts with the queried term.
        """
        m = re.match(r"^([A-Z][^:]{2,40}):\s+(.+)", s)
        if not m:
            return s
        term, defn = m.group(1).strip(), m.group(2).strip()
        term_toks = set(_tokenize(term))
        q_low = query_term.lower()
        # Only rewrite if the term is what was asked about
        if not any(t in q_low for t in term_toks if len(t) > 3):
            return s
        # Make it prose
        if defn[0].isupper():
            return f"{term} means: {defn[0].lower()}{defn[1:]}"
        return f"{term} refers to {defn}"

    q_toks = {t for t in _tokenize(q) if t not in STOP and len(t) > 2}
    if not q_toks:
        q_toks = set(_tokenize(q))

    # ── Score all good sentences from top doc ─────────────────────────────
    top_text  = re.sub(r"\s+", " ", hits[0].get("text", "")).strip()
    top_sents = re.split(r"(?<=[.!?])\s+", top_text)

    scored: List[Tuple[float, int, str]] = []
    for pos, raw in enumerate(top_sents):
        s = clean(raw)
        if not is_good(s):
            continue
        s = reformat_glossary(s, q)
        scored.append((score(s, q_toks, q), pos, s))

    if not scored:
        # Try secondary doc before giving up
        for h in hits[1:2]:
            txt2 = re.sub(r"\s+", " ", h.get("text", "")).strip()
            for pos, raw in enumerate(re.split(r"(?<=[.!?])\s+", txt2)):
                s = clean(raw)
                if is_good(s):
                    s = reformat_glossary(s, q)
                    scored.append((score(s, q_toks, q), pos, s))
            if scored:
                break

    if not scored:
        return clean(hits[0]["text"][:400]) + ("\u2026" if len(hits[0]["text"]) > 400 else "")

    # Best 3 by score, returned in reading order
    best3 = sorted(scored, key=lambda x: x[0], reverse=True)[:3]
    best3.sort(key=lambda x: x[1])
    return " ".join(s for _, _, s in best3).strip()




def _force_fetch_routed(docs: List[Dict], routed_files: List[str],
                        existing_files: set,
                        q: str = "") -> List[Dict]:
    """
    When a routed file is NOT in the BM25/FAISS top-k results at all,
    directly fetch its BEST-MATCHING chunk from the full corpus and inject it.

    FIX: previously always fetched chunks[0], which meant the wrong chunk was
    used when the answer was in a later chunk (e.g. 'hirsutism' definition is
    in glossary chunk[1], not chunk[0]).  Now scores all chunks by token
    overlap with the query and picks the highest-scoring one.
    """
    q_toks = set(_tokenize(q)) if q else set()
    injected = []
    for fname in routed_files:
        if fname in existing_files:
            continue
        chunks = [d for d in docs if d["file"] == fname]
        if not chunks:
            continue
        if q_toks and len(chunks) > 1:
            # Pick chunk with highest token overlap to query
            def overlap(c):
                return len(q_toks & set(_tokenize(c["text"])))
            best = max(chunks, key=overlap)
        else:
            best = chunks[0]
        injected.append({
            "file":  best["file"],
            "title": best.get("title", ""),
            "text":  best["text"],
            "score": 3.0,
            "_rrf":  0.1,
        })
    return injected


def retrieve(index_obj: Dict[str, Any],
             q: str,
             history: Optional[List[Dict[str, str]]] = None
             ) -> Tuple[str, List[Dict]]:
    """
    Parameters
    ----------
    index_obj : dict from load_index()
    q         : user question
    history   : list of {"role": "user"|"assistant", "content": "..."} dicts

    Returns
    -------
    (answer: str, sources: list[dict])
    """
    bm25 = index_obj["bm25"]
    docs = index_obj["docs"]
    fidx = index_obj["faiss"]
    vecs = index_obj["vecs"]

    q_expanded = _expand_query(q)

    hits_bm25  = _search_bm25(bm25, docs, q_expanded, k=10)
    hits_faiss = _search_faiss(fidx, vecs, docs, q_expanded, k=10)

    hits = _fuse_hits(hits_bm25, hits_faiss)
    hits = _dedupe(hits, max_per_file=2)

    # Force-inject routed files that didn't appear in BM25/FAISS top-k
    routed = _get_routed_files(q)
    is_gen = _is_generic_query(q)
    # For generic queries, always ensure pcos_overview is present
    if is_gen and "pcos_overview.txt" not in {h["file"] for h in hits}:
        routed = list(dict.fromkeys(["pcos_overview.txt", "pcos_info.txt"] + routed))
    if routed:
        existing = {h["file"] for h in hits}
        forced   = _force_fetch_routed(docs, routed, existing, q=q)
        if forced:
            hits = forced + hits   # prepend so they survive top_n cut

    hits = _rerank(hits, q, top_n=4)

    context = _assemble_context(hits)
    ans     = _llm_answer(q, context, history=history or [])
    if not ans:
        ans = _extractive_answer(q, hits)

    sources = [
        {"file":  h["file"],
         "title": h.get("title", ""),
         "score": round(h.get("score2", h.get("score", 0.0)), 3)}
        for h in hits
    ]
    return ans, sources
