# ingest.py
import os
import re
import shutil
import time
from functools import lru_cache

from dotenv import load_dotenv
from langchain_chroma import Chroma
from langchain_community.document_loaders import PyPDFLoader
from langchain_core.documents import Document
from langchain_core.embeddings import Embeddings
from langchain_experimental.text_splitter import SemanticChunker
from langchain_google_genai import GoogleGenerativeAIEmbeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter

load_dotenv()  # reads .env locally; on a server the platform's env vars are used

DB_DIR = "chroma_db"

# Semantic chunking embeds every sentence, which is too many API calls for the free tier.
# Off by default; set SEMANTIC_CHUNKING=1 in .env to turn it on.
USE_SEMANTIC = os.getenv("SEMANTIC_CHUNKING", "0") == "1"


# ---------------------------------------------------------------- embeddings
class ThrottledEmbeddings(Embeddings):
    """Wraps an embeddings object, stays under the free-tier 100 requests/minute limit,
    and retries on rate-limit errors and network hiccups."""

    TRANSIENT = ("429", "resource_exhausted", "disconnected", "timed out", "timeout",
                 "unavailable", "503", "connection")

    def __init__(self, inner, per_minute=80):
        self.inner = inner
        self.per_minute = per_minute
        self.sent = []  # timestamps of recently embedded texts

    def _wait_for_budget(self, n):
        while True:
            now = time.time()
            self.sent = [t for t in self.sent if now - t < 60]
            if len(self.sent) + n <= self.per_minute:
                break
            time.sleep(max(60 - (now - self.sent[0]) + 0.5, 1))
        self.sent.extend([time.time()] * n)

    def _call(self, fn, arg, tries=6):
        for attempt in range(tries):
            try:
                return fn(arg)
            except Exception as e:
                msg = str(e).lower()
                retryable = any(t in msg for t in self.TRANSIENT)
                if retryable and attempt < tries - 1:
                    wait = min(10 * (attempt + 1), 60)
                    print(f"  embedding call failed ({type(e).__name__}), retrying in {wait}s...")
                    time.sleep(wait)
                else:
                    raise

    def embed_documents(self, texts):
        out = []
        for i in range(0, len(texts), 10):
            batch = texts[i : i + 10]
            self._wait_for_budget(len(batch))
            out.extend(self._call(self.inner.embed_documents, batch))
        return out

    def embed_query(self, text):
        self._wait_for_budget(1)
        return self._call(self.inner.embed_query, text)


@lru_cache(maxsize=1)
def get_embeddings():
    """One shared instance per process, so the rate budget is tracked in one place."""
    return ThrottledEmbeddings(GoogleGenerativeAIEmbeddings(model="models/gemini-embedding-001"))


# ------------------------------------------------------------------- loading
def load_pdf(path):
    """Read a PDF and return one Document per page."""
    return PyPDFLoader(path).load()


# A heading is a short line of ALL CAPS letters/spaces/&, e.g. "PROJECTS", "WORK EXPERIENCE"
HEADING = re.compile(r"^[A-Z][A-Z &]{5,40}$")


def split_sections(text):
    """Split a page's text into (heading, body) sections at ALL-CAPS heading lines."""
    sections, heading, buf = [], "", []
    for line in text.splitlines():
        if HEADING.match(line.strip()):
            if "".join(buf).strip():
                sections.append((heading, "\n".join(buf)))
            heading, buf = line.strip(), []
        else:
            buf.append(line)
    if "".join(buf).strip():
        sections.append((heading, "\n".join(buf)))
    return sections


# ------------------------------------------------------------------ chunking
def semantic_split(text, max_chars=700):
    """Level 2: small child chunks inside a section.
    Uses semantic splitting only if enabled; otherwise a recursive splitter."""
    fallback = RecursiveCharacterTextSplitter(chunk_size=max_chars, chunk_overlap=80)
    if not USE_SEMANTIC or len(text) <= 300:
        return fallback.split_text(text)

    chunker = SemanticChunker(
        get_embeddings(),
        breakpoint_threshold_type="percentile",
        breakpoint_threshold_amount=80,       # lower = more splits, higher = fewer
    )
    try:
        pieces = chunker.split_text(text)
    except Exception:
        return fallback.split_text(text)

    # Safety net: a semantic piece can still be huge (e.g. text with no sentence punctuation)
    safe = []
    for p in pieces:
        safe.extend(fallback.split_text(p) if len(p) > max_chars else [p])
    return safe


def split_into_chunks(pages, max_parent=3000, min_chars=50, min_child=30):
    """Hierarchical: parent = section, child = small piece inside it."""
    parent_splitter = RecursiveCharacterTextSplitter(chunk_size=max_parent, chunk_overlap=0)
    chunks = []

    for page in pages:
        source = page.metadata.get("source", "")
        label = os.path.basename(source)
        page_no = page.metadata.get("page", 0)

        for s_idx, (heading, body) in enumerate(split_sections(page.page_content)):
            header = f"[{label} | {heading}]" if heading else f"[{label}]"

            for p_idx, parent_body in enumerate(parent_splitter.split_text(body)):
                if len(parent_body.strip()) < min_chars:
                    continue
                parent_id = f"{source}|{page_no}|{s_idx}|{p_idx}"
                parent_text = f"{header}\n{parent_body}"

                children = [c for c in semantic_split(parent_body) if len(c.strip()) >= min_child]
                if not children:
                    children = [parent_body]

                for child in children:
                    meta = dict(page.metadata)
                    meta["section"] = heading or ""
                    meta["parent_id"] = parent_id
                    meta["parent_text"] = parent_text      # what the LLM will actually read
                    chunks.append(Document(page_content=f"{header}\n{child}", metadata=meta))

    return chunks


# ------------------------------------------------------------------ database
def build_vector_store(chunks):
    """Embed every chunk and save the vectors to disk in ChromaDB."""
    shutil.rmtree(DB_DIR, ignore_errors=True)  # start clean so reruns don't duplicate
    return Chroma.from_documents(
        documents=chunks,
        embedding=get_embeddings(),
        persist_directory=DB_DIR,
    )


def add_pdf_to_db(db, path):
    """Add one PDF to an existing vector store.
    Returns the number of chunks added (0 if this file is already indexed).
    Raises ValueError if the PDF has no extractable text (e.g. a scan)."""
    if db.get(where={"source": path})["ids"]:   # already stored? skip
        return 0
    chunks = split_into_chunks(load_pdf(path))
    if not chunks:
        raise ValueError("No readable text found (scanned PDF?)")
    try:
        db.add_documents(chunks)
    except Exception:
        db.delete(where={"source": path})       # remove any partial chunks, then report the error
        raise
    return len(chunks)


if __name__ == "__main__":
    pages = load_pdf("data/NIC SciB.pdf")
    chunks = split_into_chunks(pages)
    print(f"Pages: {len(pages)} | Chunks kept: {len(chunks)}")

    db = build_vector_store(chunks)
    print("Vector store built and saved to", DB_DIR)

    # Quick search test: no LLM involved yet
    question = "What is the age limit for the post?"
    results = db.similarity_search_with_score(question, k=3)
    for doc, score in results:
        print(f"\n[distance {score:.3f}] page {doc.metadata['page'] + 1}")
        print(doc.page_content[:250])