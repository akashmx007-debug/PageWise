# llm_test.py
import os
from dotenv import load_dotenv
from langchain_google_genai import ChatGoogleGenerativeAI

load_dotenv()  # reads .env so GOOGLE_API_KEY is available

llm = ChatGoogleGenerativeAI(model=os.getenv("GEMINI_MODEL"), temperature=0)
response = llm.invoke("In one short sentence, what is RAG?")
print(response.content)