import json
import os
from pathlib import Path
import re
import unicodedata
from threading import BoundedSemaphore
from typing import Literal

import httpx
from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field
from qdrant_client import QdrantClient, models

ROOT = Path(__file__).resolve().parents[1] / "portable"
DATA = json.loads((ROOT / "corpus.json").read_text())
PATTERNS = [re.compile(term, re.I) for term in DATA["patterns"]]
TOPICS = len({row["topic"] for row in DATA["passages"]})
MODEL = os.getenv("SANA_LLM", "http://127.0.0.1:5391/completion")
slots = BoundedSemaphore(1)
app = FastAPI(title="Sana Health AI", docs_url=None, redoc_url=None)
CLOUD = os.getenv("SANA_CLOUD_MODEL")
if CLOUD:
    from llama_cpp import Llama, LlamaGrammar
    llm = Llama(model_path=CLOUD, n_ctx=512, n_threads=1, n_batch=32,
                n_threads_batch=1, n_gpu_layers=0, verbose=False)
    app.add_middleware(CORSMiddleware, allow_origins=["https://ayeminoo59.github.io"],
                       allow_methods=["POST"], allow_headers=["Content-Type"])


@app.get("/healthz")
def health():
    return {"status": "ok", "mode": "cloud" if CLOUD else "local"}


db = QdrantClient(":memory:")
db.create_collection("guides", vectors_config=models.VectorParams(
    size=len(PATTERNS), distance=models.Distance.COSINE))
db.upsert("guides", points=[
    models.PointStruct(id=p["id"], vector=list(map(float, p["vector"])),
                       payload={k: v for k, v in p.items() if k != "vector"})
    for p in DATA["passages"]
])


class Question(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    question: str = Field(min_length=1, max_length=240)
    language: Literal["my", "en"]


def search(text):
    vector = [float(3 if i < TOPICS else 1) if pattern.search(text) else 0.0
              for i, pattern in enumerate(PATTERNS)]
    ids = [i for i, value in enumerate(vector[:TOPICS]) if value]
    if not ids:
        return []
    result = db.query_points("guides", query=vector, limit=6, query_filter=models.Filter(
        must=[models.FieldCondition(key="topic", match=models.MatchAny(any=ids))]))
    rows = [point.payload for point in result.points]
    focused = {row["id"] for row in DATA["passages"]
               if any(x and y for x, y in zip(vector[TOPICS:], row["vector"][TOPICS:]))}
    return [row for row in rows if row["id"] in focused] or rows


def generate(text, rows):
    choices = [p["en"] for p in rows]
    if CLOUD:
        # Generate one source ID to keep CPU use low on the free server.
        options = "\n".join(f"{i}. {line}" for i, line in enumerate(choices))
        prompt = ("<|im_start|>system\nPick the best answer by number.<|im_end|>\n"
                  "<|im_start|>user\n" + options + "\nQuestion: " + re.sub("[<>]", "", text)[:75]
                  + "<|im_end|>\n<|im_start|>assistant\n")
        grammar = "root ::= " + " | ".join(f'"{i}"' for i in range(len(rows))) + "\n"
        answer = llm(prompt, max_tokens=1, temperature=0,
                     grammar=LlamaGrammar.from_string(grammar, verbose=False))
        choice = answer["choices"][0]["text"]
        if choice not in {str(i) for i in range(len(rows))}:
            raise ValueError("Unknown passage")
        return rows[int(choice)]
    context = "\n".join("- " + s for s in choices)
    prompt = ("<|im_start|>system\nCopy the single best sentence for the question. "
              "Use only the supplied text.<|im_end|>\n<|im_start|>user\n"
              + context + "\nQuestion: " + re.sub("[<>]", "", text)[:150]
              + "<|im_end|>\n<|im_start|>assistant\n")
    # A reply must match a full source sentence in both languages.
    grammar = "root ::= " + " | ".join(map(json.dumps, choices)) + "\n"
    with httpx.Client(timeout=45, trust_env=False) as client:
        result = client.post(MODEL, json={"prompt": prompt, "grammar": grammar,
                                        "n_predict": 64, "temperature": 0, "cache_prompt": False})
        result.raise_for_status()
        sentence = result.json()["content"].strip()
    return next(p for p in rows if p["en"] == sentence)


@app.post("/api/ask")
def ask(body: Question, response: Response):
    response.headers["Cache-Control"] = "no-store"
    q = unicodedata.normalize("NFC", body.question)
    q = re.sub(r"[\u200b-\u200d\ufeff]", "", q)
    q = re.sub(r"([\u1000-\u109f])\s+(?=[\u1000-\u109f])", r"\1", q)
    q = re.sub("၀(?=မ်း)", "ဝ", q)
    q = " ".join(q.split())
    if re.search(DATA["urgent"], q, re.I):
        return {"kind": "urgent"}
    if re.search(DATA["excluded"], q, re.I):
        return {"kind": "outside"}
    rows = search(q)
    if not rows:
        return {"kind": "outside"}
    if not slots.acquire(blocking=False):
        raise HTTPException(429, "Busy")
    try:
        row = generate(q, rows)
    except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError, StopIteration, RuntimeError, IndexError):
        raise HTTPException(503, "Model unavailable") from None
    finally:
        slots.release()
    return {"kind": "rag", "id": row["id"], "answer": row[body.language],
            "source": row["url"]}


app.mount("/", StaticFiles(directory=ROOT / "dist", html=True))
