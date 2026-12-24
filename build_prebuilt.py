# build_prebuilt.py  -> rebuilds prebuilt_db/, the ready-made index of the sample paper
#
# A fresh deploy copies prebuilt_db/ to chroma_db/ (see the top of api.py), so chroma.sqlite3
# must sit directly inside prebuilt_db/. Run this after changing the sample PDF, the chunking or
# the embedding model, then commit the whole folder. Your own chroma_db/ is not touched.
import os
import shutil
import tempfile

from dotenv import load_dotenv
load_dotenv()

import chromadb
from langchain_chroma import Chroma
from ingest import add_pdf_to_db, get_embeddings

OUT_DIR = "prebuilt_db"

os.makedirs("data", exist_ok=True)
shutil.copy("sample_data/rag_survey.pdf", "data/rag_survey.pdf")

# Build in a temp folder and swap it in only when it is complete, so a failed run
# (e.g. quota reached) cannot leave an empty index in prebuilt_db/.
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
    with chromadb.PersistentClient(path=tmp) as client:
        db = Chroma(client=client, embedding_function=get_embeddings())
        added = add_pdf_to_db(db, "data/rag_survey.pdf")
    shutil.rmtree(OUT_DIR, ignore_errors=True)
    shutil.copytree(tmp, OUT_DIR)

print(f"Built {OUT_DIR}/ with {added} chunks from rag_survey.pdf")
