# reindex.py  -> rebuilds the whole vector store from every PDF in data/
import glob
import shutil
from langchain_chroma import Chroma
from ingest import DB_DIR, get_embeddings, load_pdf, split_into_chunks

shutil.rmtree(DB_DIR, ignore_errors=True)
db = Chroma(persist_directory=DB_DIR, embedding_function=get_embeddings())

for path in sorted(glob.glob("data/*.pdf")):
    path = path.replace("\\", "/")  # keep the same 'data/name.pdf' format everywhere
    chunks = split_into_chunks(load_pdf(path))
    db.add_documents(chunks)
    print(path, "->", len(chunks), "chunks")