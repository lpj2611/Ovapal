from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
from pathlib import Path
from dotenv import load_dotenv
import threading
import logging

import rag_min

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("ovapal-rag")

app = FastAPI(title="Ovapal RAG", version="3.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:8080",
        "http://127.0.0.1:8080",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "*",   # dev only — tighten for production
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Global index state ─────────────────────────────────────────────────────────
LOCK        = threading.Lock()
INDEX_OBJ: Optional[Dict[str, Any]] = None   # exactly what load_index() returns


class ChatReq(BaseModel):
    q: str
    history: List[Dict[str, str]] = []


class ChatResp(BaseModel):
    answer: str
    sources: List[Dict] = []


# ── Startup ────────────────────────────────────────────────────────────────────
def _load():
    """Load (or build then load) the BM25 index. Called at startup and on /ingest."""
    global INDEX_OBJ
    with LOCK:
        try:
            INDEX_OBJ = rag_min.load_index()
            logger.info("Index loaded: %d chunks", len(INDEX_OBJ.get("docs", [])))
        except Exception as e:
            logger.warning("load_index failed (%s), rebuilding…", e)
            rag_min.build_index("data")
            INDEX_OBJ = rag_min.load_index()
            logger.info("Index rebuilt: %d chunks", len(INDEX_OBJ.get("docs", [])))


@app.on_event("startup")
def on_startup():
    load_dotenv(dotenv_path=Path(__file__).parent / ".env")
    _load()


# ── Health ─────────────────────────────────────────────────────────────────────
@app.get("/health")
def health():
    n = len((INDEX_OBJ or {}).get("docs", []))
    return {"ok": True, "version": app.version, "chunks": n}


# ── Ingest ─────────────────────────────────────────────────────────────────────
@app.post("/ingest")
def ingest():
    """Rebuild the BM25 index from the data/ folder."""
    _load()
    return {"ok": True, "chunks": len((INDEX_OBJ or {}).get("docs", []))}


# ── Chat ───────────────────────────────────────────────────────────────────────
_DISCLAIMER = (
    "\n\n— For informational purposes only. Not a substitute for medical advice."
)


@app.post("/chat", response_model=ChatResp)
def chat(r: ChatReq):
    if INDEX_OBJ is None:
        _load()

    # Sanitise history: keep only dicts that have both 'role' and 'content'
    # (the frontend may include the initial greeting which could be malformed)
    clean_history = [
        h for h in (r.history or [])
        if isinstance(h, dict) and "role" in h and "content" in h
    ]

    try:
        # Direct call — no dynamic dispatch, no silent exception swallowing
        answer, sources = rag_min.retrieve(
            INDEX_OBJ,
            r.q,
            history=clean_history,
        )
    except Exception as e:
        logger.exception("rag_min.retrieve failed for q=%r", r.q)
        raise HTTPException(status_code=500, detail=str(e))

    # Only append disclaimer if the answer doesn't already contain one
    if answer and "not medical advice" not in answer.lower() and "educational" not in answer.lower():
        answer = answer.rstrip() + _DISCLAIMER

    return ChatResp(answer=answer, sources=sources)