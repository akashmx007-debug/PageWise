from dotenv import load_dotenv
load_dotenv()

from langchain_google_genai import GoogleGenerativeAIEmbeddings

emb = GoogleGenerativeAIEmbeddings(model="models/gemini-embedding-001")
vector = emb.embed_query("hello world")
print("OK, vector length:", len(vector))