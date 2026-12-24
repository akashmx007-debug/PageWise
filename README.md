# PageWise

**Chat with your documents. Every answer cites the page.**

PageWise is a Retrieval-Augmented Generation (RAG) app. Upload PDFs, ask questions in plain English, and get answers grounded in your documents, with page-level source citations so you can verify every claim.

**Live demo:** https://page-wise-gamma.vercel.app
**API docs (Swagger):** https://pagewise-m8y3.onrender.com/docs

> The demo runs on free hosting. If it has been idle, the server takes about a minute to wake up. The welcome screen says so while you wait, and the sample paper appears in the library once the server is up.

![An answer in PageWise with the cited passage open beside it and the matching lines highlighted](docs/screenshot-chat-light.jpg)

| Home screen (Light mode) | Dark mode |
| :---: | :---: |
| ![PageWise home screen](docs/screenshot-home.jpg) | ![PageWise dark mode](docs/screenshot-dark.jpg) |

---

## Features

- **PDF upload and indexing**: extract text page by page, chunk it, embed it, and store it in ChromaDB.
- **Cited answers**: every citation links to its page and opens the retrieved passage beside the answer, with the lines closest to the claim highlighted.
- **Hierarchical chunking** (small-to-big): small chunks are searched, the larger parent section is sent to the LLM for context.
- **Structure-aware splitting**: detects ALL-CAPS section headings and prefixes each chunk with `[file | SECTION]`.
- **Follow-up questions**: chat history is condensed into a standalone question before retrieval.
- **"Not found" safeguard**: a distance threshold plus a strict prompt make the model say it could not find the answer instead of guessing.
- **Per-document filter**: search all documents or just one.
- **UI**: React app with Markdown answers, a library with drag-and-drop upload and progress for each file, Stop and copy buttons, light and dark themes, and a layout for phones.

---

## Architecture

```
            ┌────────────────────────────┐
            │  React + TypeScript (Vite) │   Vercel
            └─────────────┬──────────────┘
                          │ REST (JSON)
            ┌─────────────▼──────────────┐
            │      FastAPI backend       │   Render
            │  /chat  /upload  /documents│
            └───┬─────────────────────┬──┘
                │                     │
       ┌────────▼────────┐   ┌────────▼─────────┐
       │    ChromaDB     │   │   Google Gemini  │
       │ (vector store)  │   │ embeddings + LLM │
       └─────────────────┘   └──────────────────┘
```

### Indexing pipeline (on upload)

1. **Load**: `PyPDFLoader` reads the PDF into pages.
2. **Section split**: pages are split at detected headings into parent sections (max 3000 characters).
3. **Child chunks**: each parent is split into small chunks (about 700 characters, 80 overlap). Optional semantic splitting is available with `SEMANTIC_CHUNKING=1`.
4. **Embed**: child chunks are embedded with `gemini-embedding-001`, through a rate-limited wrapper (batches, retries, backoff) that respects the free-tier quota.
5. **Store**: children go into ChromaDB. The parent text, section name, page and source are kept in each child's metadata.

### Query pipeline (on `/chat`)

1. **Condense**: with chat history, the LLM rewrites the follow-up into a standalone question.
2. **Retrieve**: top-k similarity search in ChromaDB, optionally filtered to one document.
3. **Gate**: if the best distance is worse than `HARD_LIMIT`, return "not found" without calling the LLM.
4. **Re-rank**: a small boost for chunks whose section heading matches words in the question, then keep only results within `MARGIN` of the best.
5. **Small-to-big**: swap child chunks for their deduplicated parent sections (up to 3).
6. **Generate**: Gemini answers using only that context, and the sources (file, page, passage) are returned with the answer.

---

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, react-markdown |
| Backend | Python, FastAPI, Uvicorn |
| RAG | LangChain, ChromaDB, PyPDF |
| Models | Google Gemini (`gemini-embedding-001` for embeddings; `gemini-flash-lite-latest` for answers) |
| Hosting | Render (API), Vercel (frontend) |

---

## Run locally

### Prerequisites
- Python 3.12
- Node.js 18+
- A Google Gemini API key from [Google AI Studio](https://aistudio.google.com/)

### Backend

```bash
python -m venv venv
# Windows: venv\Scripts\activate     macOS/Linux: source venv/bin/activate
pip install -r requirements-render.txt

cp .env.example .env     # then add your key
uvicorn api:app --reload --port 8000
```

Open http://localhost:8000/docs for the Swagger UI.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. By default the frontend calls `http://localhost:8000`.

### Environment variables

**Backend (`.env`)**

| Variable | Purpose | Example |
|---|---|---|
| `GOOGLE_API_KEY` | Gemini API key | `your-key` |
| `GEMINI_MODEL` | Model used for answers | `gemini-flash-lite-latest` |
| `ALLOWED_ORIGINS` | CORS origins, comma-separated, no spaces, no trailing slash | `https://page-wise-gamma.vercel.app,http://localhost:5173` |
| `SEMANTIC_CHUNKING` | Set to `1` to enable semantic splitting (uses many more embedding calls) | `0` |

**Frontend**

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | Backend base URL (set at build time on Vercel) |

Never commit `.env`. Use a separate API key for the deployed app.

---

## Deployment

- **Backend (Render, free web service)**
  - Build: `pip install -r requirements-render.txt`
  - Start: `uvicorn api:app --host 0.0.0.0 --port $PORT`
  - Env: `GOOGLE_API_KEY`, `GEMINI_MODEL`, `ALLOWED_ORIGINS`, `PYTHON_VERSION`
- **Frontend (Vercel)**
  - Root directory: `frontend`
  - Env: `VITE_API_URL` pointing at the Render URL. Redeploy after changing it, because Vite embeds it at build time.

The sample paper ships already indexed in `prebuilt_db/`. On startup the API copies it to `chroma_db/` if there is no database yet, so the demo has something to query without re-embedding the paper. After changing the sample PDF, the chunking or the embedding model, run `python build_prebuilt.py` and commit the `prebuilt_db/` folder.

---

## Design decisions

- **Gemini API embeddings instead of a local model**: no PyTorch or model download, which keeps the app within Render's 512 MB free tier.
- **Throttled embedding wrapper**: the free tier allows about 100 embedding requests per minute, so calls are batched, rate-limited and retried.
- **Small-to-big retrieval**: small chunks match precisely, while parent sections give the LLM enough context to answer.
- **Two guards against hallucination**: a distance gate before the LLM, and a prompt that requires the exact "could not find" reply.
- **Threshold tuning**: Gemini embedding distances are tightly packed (relevant results around 0.40–0.50, irrelevant around 0.57+), so thresholds were set from observed distances rather than assumed.

---

## Limitations

- **Free-tier hosting**: the server sleeps after about 15 minutes idle, and its disk is wiped on restart. Uploaded documents do not persist, so after a restart only the sample paper is available.
- **Heading detection is a regex** (ALL-CAPS lines). It suits resumes and many papers, but it will miss other heading styles.
- **Text PDFs only**: scanned PDFs and images are not supported (no OCR).
- **Pages are split individually**, so a section that spans pages is chunked per page.
- **Public endpoints with no authentication**: anyone with the URL can use the app's API quota.

---

## Roadmap

- Evaluation set with retrieval hit-rate and answer-quality metrics
- Streaming responses (SSE)
- Delete-document endpoint
- Persistent vector storage and rate limiting
- OCR for scanned documents

---

## Sample document and attribution

The demo indexes this open-access paper, used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/):

> Genesis, J. (2025). *Retrieval-Augmented Text Generation: Methods, Challenges, and Applications*. Preprints.org.

---

## Author

**Akash M**, Bengaluru
[GitHub](https://github.com/akashmx007-debug) · [LinkedIn](https://www.linkedin.com/in/akashm302003) · akashmx007@gmail.com
