# rag.py
import os
import re
from langchain_core.documents import Document
from dotenv import load_dotenv
from langchain_chroma import Chroma
from langchain_google_genai import ChatGoogleGenerativeAI
from ingest import get_embeddings, DB_DIR

load_dotenv()

DISTANCE_THRESHOLD = 1.2  # lower distance = more similar; tuned on Day 3


def load_vector_store():
    """Open the vector database saved by ingest.py (no re-embedding needed)."""
    return Chroma(persist_directory=DB_DIR, embedding_function=get_embeddings())


def get_llm():
    # temperature=0 -> least random, most consistent answers (good for factual Q&A)
    return ChatGoogleGenerativeAI(model=os.getenv("GEMINI_MODEL"), temperature=0)


def retrieve(db, question, k=12, margin=0.35, hard_limit=1.4, source=None, max_parents=3):
    flt = {"source": f"data/{source}"} if source else None
    results = db.similarity_search_with_score(question, k=k, filter=flt)
    if not results:
        return []

    q_words = {w.rstrip("s") for w in re.findall(r"[a-z]+", question.lower()) if len(w) > 3}

    adjusted = []
    for doc, score in results:
        section = (doc.metadata.get("section") or "").lower()
        bonus = 0.5 if any(w in section for w in q_words) else 0.0
        adjusted.append((doc, score - bonus))
    adjusted.sort(key=lambda x: x[1])

    best = adjusted[0][1]
    if best > hard_limit:
        return []
    selected = [(doc, s) for doc, s in adjusted if s <= best + margin]

    # Hierarchical step: swap each matched child for its parent section (deduplicated)
    parents, seen = [], set()
    for doc, s in selected:
        pid = doc.metadata.get("parent_id") or id(doc)
        if pid in seen:
            continue
        seen.add(pid)
        text = doc.metadata.get("parent_text") or doc.page_content
        parents.append((Document(page_content=text, metadata=doc.metadata), s))
    return parents[:max_parents]


def format_context(results):
    """One text block, each chunk labelled with its source and page."""
    parts = []
    for i, (doc, score) in enumerate(results, start=1):
        source = doc.metadata.get("source", "unknown")
        page = doc.metadata.get("page", 0) + 1
        parts.append(f"[Source {i}: {source}, page {page}]\n{doc.page_content}")
    return "\n\n".join(parts)


PROMPT_TEMPLATE = """You are a helpful assistant that answers questions about a document.
Use ONLY the context below to answer. If the answer is not in the context,
say "I could not find this in the document." Do not use outside knowledge.
Mention the source numbers you used, like [Source 1].

Context:
{context}

Question: {question}

Answer:"""


def build_prompt(question, context):
    return PROMPT_TEMPLATE.format(context=context, question=question)


def to_text(response):
    """LLM replies can be a plain string or a list of parts; always return a string."""
    content = response.content
    if isinstance(content, list):
        return "".join(p.get("text", "") if isinstance(p, dict) else str(p) for p in content)
    return content
CONDENSE_PROMPT = """Given the chat history and a follow-up question, rewrite the
follow-up as a standalone question that can be understood without the history.
If it is already standalone, return it unchanged. Return ONLY the question.

Chat history:
{history}

Follow-up question: {question}

Standalone question:"""


def condense_question(llm, question, history):
    """Turn a follow-up like 'what about OBC?' into a self-contained question."""
    if not history:
        return question
    recent = "\n".join(f"{m['role']}: {m['content']}" for m in history[-6:])  # last 6 messages
    prompt = CONDENSE_PROMPT.format(history=recent, question=question)
    return to_text(llm.invoke(prompt)).strip()

def answer_question(db, llm, question, history=None, source=None):
    standalone = condense_question(llm, question, history or [])
    results = retrieve(db, standalone, source=source)
    if not results:
        return "I could not find this in the document.", []

    prompt = build_prompt(standalone, format_context(results))
    answer = to_text(llm.invoke(prompt))
    sources = [
        {
            "n": i,
            "file": os.path.basename(doc.metadata["source"]),
            "page": doc.metadata["page"] + 1,
            "text": doc.page_content,
        }
        for i, (doc, _) in enumerate(results, start=1)
    ]
    return answer, sources


if __name__ == "__main__":
    db = load_vector_store()
    llm = get_llm()
    answer, sources = answer_question(db, llm, "What is the age limit for the post?")
    print(answer)
    for s in sources:
        print(f"[Source {s['n']}] {s['file']}, page {s['page']}")