# api.py
import os
import shutil
import threading
from typing import List, Literal, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from pypdf import PdfReader

load_dotenv()  # reads .env locally; on the server the environment provides the values

# --- Use the pre-built sample index if there is no database yet (e.g. fresh Render deploy) ---
# Must run BEFORE the vector store is opened below, so no embedding calls are needed.
if not os.path.exists("chroma_db") and os.path.isdir("prebuilt_db"):
    shutil.copytree("prebuilt_db", "chroma_db")
    os.makedirs("data", exist_ok=True)
    if os.path.exists("sample_data/rag_survey.pdf"):
        shutil.copy("sample_data/rag_survey.pdf", "data/rag_survey.pdf")

from ingest import add_pdf_to_db  # noqa: E402
from rag import answer_question, get_llm, load_vector_store  # noqa: E402

MAX_UPLOAD_MB = 5
MAX_PAGES = 40
QUOTA_MSG = (
    "The daily Gemini API limit for this free demo has been reached. "
    "Please try again later."
)


def is_quota_error(e: Exception) -> bool:
    s = str(e).lower()
    return "429" in s or "resource_exhausted" in s or "quota" in s


app = FastAPI(title="PageWise API", version="1.0.0")

# CORS: browsers only let the frontend call this API if its origin is listed here.
# ALLOWED_ORIGINS is a comma-separated list, e.g.
#   https://page-wise-gamma.vercel.app,http://localhost:5173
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
    """If the index is still empty, index the bundled sample PDFs (fallback only)."""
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


# ---------- Schemas ----------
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


class DocumentInfo(BaseModel):
    name: str
    pages: Optional[int] = None  # total pages in the PDF, when the loader recorded it
    passages: int = 0            # chunks stored for this file


class DocumentList(BaseModel):
    documents: List[str]
    details: List[DocumentInfo] = []  # same files, same order, with counts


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
    except Exception as e:
        if is_quota_error(e):
            raise HTTPException(status_code=429, detail=QUOTA_MSG)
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

        data = f.file.read()
        if len(data) > MAX_UPLOAD_MB * 1024 * 1024:
            results.append(UploadResult(
                filename=name, status="error",
                message=f"File is larger than {MAX_UPLOAD_MB} MB (demo limit)."))
            continue

        path = f"data/{name}"
        with open(path, "wb") as out:
            out.write(data)

        try:
            if len(PdfReader(path).pages) > MAX_PAGES:
                os.remove(path)
                results.append(UploadResult(
                    filename=name, status="error",
                    message=f"PDF has more than {MAX_PAGES} pages (demo limit)."))
                continue
            added = add_pdf_to_db(db, path)
            if added:
                results.append(UploadResult(filename=name, status="added", chunks_added=added))
            else:
                results.append(UploadResult(filename=name, status="already_indexed"))
        except ValueError as e:  # scanned PDF with no text
            results.append(UploadResult(filename=name, status="error", message=str(e)))
        except Exception as e:
            msg = QUOTA_MSG if is_quota_error(e) else f"Could not index this file: {e}"
            results.append(UploadResult(filename=name, status="error", message=msg))
    return results


@app.get("/documents", response_model=DocumentList)
def documents():
    """List the files currently indexed."""
    metas = db.get(include=["metadatas"])["metadatas"]
    found = {}
    for m in metas:
        if not m or "source" not in m:
            continue
        name = os.path.basename(m["source"])
        info = found.setdefault(name, DocumentInfo(name=name))
        info.passages += 1
        info.pages = info.pages or m.get("total_pages")
    names = sorted(found)
    return DocumentList(documents=names, details=[found[n] for n in names])