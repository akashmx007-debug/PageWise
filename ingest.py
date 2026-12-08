# ingest.py
from functools import lru_cache
from langchain_experimental.text_splitter import SemanticChunker
import shutil
from langchain_community.document_loaders import PyPDFLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_chroma import Chroma
import os
import re
from langchain_core.documents import Document

DB_DIR = "chroma_db"
EMBED_MODEL = "sentence-transformers/all-MiniLM-L6-v2"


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


@lru_cache(maxsize=1)
def _shared_embeddings():
    """Load the embedding model once and reuse it for semantic splitting."""
    return get_embeddings()


def semantic_split(text, max_chars=700):
    """Level 2: split a section where the meaning shifts (embedding similarity drops)."""
    if len(text) <= 300:                      # tiny sections: nothing to split
        return [text]
    chunker = SemanticChunker(
        _shared_embeddings(),
        breakpoint_threshold_type="percentile",
        breakpoint_threshold_amount=80,       # lower = more splits, higher = fewer
    )
    try:
        pieces = chunker.split_text(text)
    except Exception:
        return [text]

    # Safety net: a semantic piece can still be huge (e.g. text with no sentence punctuation)
    fallback = RecursiveCharacterTextSplitter(chunk_size=max_chars, chunk_overlap=80)
    safe = []
    for p in pieces:
        safe.extend(fallback.split_text(p) if len(p) > max_chars else [p])
    return safe


def split_into_chunks(pages, max_parent=3000, min_chars=50, min_child=30):
    """Hierarchical: parent = section, child = semantic piece inside it."""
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

def get_embeddings():
    return HuggingFaceEmbeddings(model_name=EMBED_MODEL)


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
    db.add_documents(chunks)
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