# debug_retrieval.py  -> usage: python debug_retrieval.py "your question"
import sys
from rag import load_vector_store

db = load_vector_store()
question = " ".join(sys.argv[1:]) or "When did Akash complete his blockchain research internship?"

# k=8 and NO threshold, so we see everything the search finds
for rank, (doc, score) in enumerate(db.similarity_search_with_score(question, k=8), start=1):
    print(f"#{rank}  distance={score:.3f}  file={doc.metadata['source']}  page={doc.metadata['page'] + 1}")
    print(doc.page_content[:300].replace("\n", " | "))
    print("-" * 70)
    