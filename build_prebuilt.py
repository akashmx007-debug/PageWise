import os, shutil
from dotenv import load_dotenv
load_dotenv()

from rag import load_vector_store
from ingest import add_pdf_to_db

os.makedirs("data", exist_ok=True)
shutil.copy("sample_data/rag_survey.pdf", "data/rag_survey.pdf")

db = load_vector_store()
add_pdf_to_db(db, "data/rag_survey.pdf")
print("Built index for rag_survey.pdf")