# embed_demo.py
from langchain_huggingface import HuggingFaceEmbeddings
import math

# This model runs locally and is free. First run downloads ~90 MB.
embeddings = HuggingFaceEmbeddings(model_name="sentence-transformers/all-MiniLM-L6-v2")

def cosine_similarity(a, b):
    """1.0 = same direction (same meaning), near 0 = unrelated."""
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(y * y for y in b))
    return dot / (norm_a * norm_b)

sentences = [
    "What is the maximum age limit for OBC candidates?",
    "Upper age relaxation for candidates in the OBC category",
    "The office is located in New Delhi",
]

vectors = embeddings.embed_documents(sentences)
print("Vector length:", len(vectors[0]))
print("First 5 numbers:", [round(x, 3) for x in vectors[0][:5]])

print("\nSimilarity 1 vs 2 (same meaning):", round(cosine_similarity(vectors[0], vectors[1]), 3))
print("Similarity 1 vs 3 (different topic):", round(cosine_similarity(vectors[0], vectors[2]), 3))