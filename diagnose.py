# diagnose.py  -> shows every stage of the pipeline for one question
import os
from collections import Counter
from rag import load_vector_store, get_llm, retrieve, format_context, build_prompt, to_text

SOURCE = "Cisco_Software_Engineer.pdf"
QUESTION = "list the projects akash built"

db = load_vector_store()

# STAGE 1: what is actually stored in the database?
data = db.get(include=["metadatas", "documents"])
print("Chunks per file:", dict(Counter(os.path.basename(m["source"]) for m in data["metadatas"])))
cisco = [d for d, m in zip(data["documents"], data["metadatas"]) if m["source"].endswith(SOURCE)]
print("\nFirst line of each Cisco chunk:")
for d in cisco:
    print("  ", d.split("\n")[0][:70])

# STAGE 2: what does retrieve() keep for this question?
results = retrieve(db, QUESTION, source=SOURCE)
print(f"\nretrieve() kept {len(results)} chunk(s):")
for doc, score in results:
    print(f"  distance={score:.3f} | {doc.page_content[:90]!r}")

# STAGE 3: what is sent to the LLM, and what does it answer?
context = format_context(results)
print("\n--- CONTEXT SENT TO THE LLM ---\n" + context)
print("\n--- LLM ANSWER ---")
print(to_text(get_llm().invoke(build_prompt(QUESTION, context))))