# api.py
import os
from typing import List, Literal, Optional
import shutil
import threading
from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from ingest import add_pdf_to_db
from rag import answer_question, get_llm, load_vector_store

load_dotenv()  # reads .env locally; on the server the systemd EnvironmentFile provides the values

app = FastAPI(title="PageWise API", version="1.0.0")

# CORS: browsers only let the frontend call this API if its origin is listed here.
# ALLOWED_ORIGINS is a comma-separated list, e.g.
#   https://pagewise.vercel.app,http://localhost:5173
origins = [
    o.strip()
    for o in os.getenv("ALLOWED_ORIGINS", "http://localhost:5173").split(",")
    if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Heavy objects are created once at startup, not on every request
db = load_vector_store()
llm = get_llm()
os.makedirs("data", exist_ok=True)

def seed_samples():
    """On a fresh/empty index (e.g. after Render wakes up), index the bundled sample PDFs."""
    try:
        if db.get(limit=1)["ids"]:
            return
        os.makedirs("data", exist_ok=True)
        if not os.path.isdir("sample_data"):
            return
        for name in os.listdir("sample_data"):
            if name.lower().endswith(".pdf"):
                shutil.copy(f"sample_data/{name}", f"data/{name}")
                add_pdf_to_db(db, f"data/{name}")
                print("Seeded sample:", name)
    except Exception as e:
        print("Seeding failed:", e)

threading.Thread(target=seed_samples, daemon=True).start()

# ---------- Schemas (these become the Swagger docs AND the TypeScript types later) ----------
class Message(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    question: str
    history: List[Message] = []
    source: Optional[str] = None   # filename to restrict the search to


class Source(BaseModel):
    n: int
    file: str
    page: int
    text: str


class ChatResponse(BaseModel):
    answer: str
    sources: List[Source]


class UploadResult(BaseModel):
    filename: str
    status: Literal["added", "already_indexed", "error"]
    chunks_added: int = 0
    message: str = ""


class DocumentList(BaseModel):
    documents: List[str]


# ---------- Endpoints ----------
@app.post("/chat", response_model=ChatResponse)
def chat(req: ChatRequest):
    """Ask a question about the indexed documents (with chat history for follow-ups)."""
    if not req.question.strip():
        raise HTTPException(status_code=400, detail="Question must not be empty")
    try:
        answer, sources = answer_question(
    db, llm, req.question, [m.model_dump() for m in req.history],
    os.path.basename(req.source) if req.source else None,
)
    except Exception as e:  # e.g. LLM rate limit or network problem
        raise HTTPException(status_code=502, detail=f"LLM call failed: {e}")
    return ChatResponse(answer=answer, sources=sources)


@app.post("/upload", response_model=List[UploadResult])
def upload(files: List[UploadFile] = File(...)):
    """Upload one or more PDFs; each is chunked, embedded and stored."""
    results = []
    for f in files:
        name = os.path.basename(f.filename or "")
        if not name.lower().endswith(".pdf"):
            results.append(UploadResult(filename=name, status="error",
                                        message="Only PDF files are supported"))
            continue
        path = f"data/{name}"
        with open(path, "wb") as out:
            out.write(f.file.read())
        try:
            added = add_pdf_to_db(db, path)
            if added:
                results.append(UploadResult(filename=name, status="added", chunks_added=added))
            else:
                results.append(UploadResult(filename=name, status="already_indexed"))
        except ValueError as e:  # scanned PDF with no text
            results.append(UploadResult(filename=name, status="error", message=str(e)))
    return results


@app.get("/documents", response_model=DocumentList)
def documents():
    """List the files currently indexed."""
    metas = db.get(include=["metadatas"])["metadatas"]
    names = sorted({os.path.basename(m["source"]) for m in metas if m and "source" in m})
    return DocumentList(documents=names)