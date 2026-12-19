# DocChat

DocChat makes long documents easier to search. Upload a PDF or DOCX, ask a question, and check the pages behind the answer. There is also a reader that can read the extracted text aloud.

[![CI](https://github.com/sambitpurohit01/docchat/actions/workflows/ci.yml/badge.svg)](https://github.com/sambitpurohit01/docchat/actions/workflows/ci.yml)

The app has a React frontend and an Express API. It uses MongoDB Atlas Vector Search to find relevant passages and Gemini to write an answer from those passages.

## What you can do

- Register and sign in with a JWT-backed session.
- Upload PDF and DOCX files up to 10 MB.
- Extract text page by page and process it asynchronously.
- Ask questions about a ready document and receive answers with page citations.
- Browse the extracted text and listen to it with captions and playback controls.
- Keep documents, chunks, and chat history scoped to their owner.

## How a question is answered

1. Upload a PDF or DOCX. The API accepts files up to 10 MB and returns while processing continues.
2. The server extracts page text and splits it into chunks of about 800 characters, with 120 characters of overlap. Chunks stay within their original page so citations remain useful.
3. Gemini creates a 768-dimensional embedding for each chunk. MongoDB stores each chunk with its page, document, and owner.
4. When you ask a question, the API searches the five closest chunks, filtered by both the document and its owner.
5. Gemini writes an answer using those passages. The response includes page citations and is saved in the document's chat history.

If there are no relevant passages, the app returns a no-answer message instead of asking Gemini to guess. Retrieved document text is still untrusted input, so the prompt's safety instructions reduce risk but cannot eliminate it.

## Architecture

```mermaid
flowchart LR
  Browser[React + Vite]
  API[Express REST API]
  DB[(MongoDB Atlas)]
  Vector[Atlas Vector Search]
  Embed[Gemini Embeddings]
  LLM[Gemini LLM]
  Speech[Browser Web Speech API]

  Browser -- JSON + JWT --> API
  API --> DB
  API -- extract, chunk, embed --> Embed
  Embed --> DB
  API -- scoped top-5 retrieval --> Vector
  Vector --> API
  API -- retrieved context --> LLM
  LLM --> API
  Browser --> Speech
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the data model, API map, and design trade-offs. See [docs/PORTFOLIO.md](docs/PORTFOLIO.md) for resume bullets and a project pitch.

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | React 18, Vite, React Router, Tailwind CSS, Axios |
| Backend | Node.js, Express, Mongoose, Zod |
| Data and retrieval | MongoDB Atlas, Atlas Vector Search |
| AI | Gemini embeddings (`gemini-embedding-001`) and Gemini generation (`gemini-2.5-flash` by default) |
| File processing | Multer, `pdf-parse`, Mammoth |
| Security | bcrypt password hashing, JWT, Helmet, CORS allowlist, per-route rate limits, document ownership checks |
| Accessibility | Web Speech API, live captions, keyboard-operable controls, ARIA tabs/live regions |

## Run locally

### Prerequisites

- Node.js 24 LTS and npm
- A MongoDB Atlas database
- A Google Gemini API key
- An Atlas Vector Search index named `chunks_vector_index`

### 1. Configure environment files

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Set these values in `server/.env`:

```dotenv
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/<database>
JWT_SECRET=<random-long-secret>
CLIENT_ORIGIN=http://localhost:5173
EMBEDDING_API_KEY=<Gemini API key>
LLM_API_KEY=<Gemini API key>
```

Generate a JWT secret locally with `openssl rand -base64 32`. Keep both `.env` files private; they are ignored by Git. Do not paste API keys into issues, source files, or screenshots.

`client/.env` can keep the example value:

```dotenv
VITE_API_URL=http://localhost:5000/api
```

### 2. Create the Atlas collection and vector index

In Atlas Data Explorer, create a `chunks` collection in the same database if it does not exist yet. Then create a Search index on that collection named `chunks_vector_index`, using this definition:

```json
{
  "fields": [
    { "type": "vector", "path": "embedding", "numDimensions": 768, "similarity": "dotProduct" },
    { "type": "filter", "path": "documentId" },
    { "type": "filter", "path": "userId" }
  ]
}
```

Wait until the index is ready before testing chat. The vector dimensions must match `EMBEDDING_DIMENSIONS` in `server/.env`.

### 3. Install and start

From the repository root:

```bash
npm run setup
npm run dev
```

Open `http://localhost:5173`. The API health check is `http://localhost:5000/api/health`. Stop both local processes with `Ctrl+C`.

The server can start without Gemini keys, but full upload processing and question answering need them. The Atlas vector index is required for retrieval.

## Tests and build

```bash
npm test
npm run build
```

The server and client have separate test suites; GitHub Actions runs both and builds the frontend on pushes and pull requests. Tests use mocked Mongoose models, so they do not require an Atlas connection. The app itself does require MongoDB to start.

## API overview

All document routes require `Authorization: Bearer <token>`.

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | API and database health |
| `POST` | `/api/auth/register` | Create an account |
| `POST` | `/api/auth/login` | Sign in |
| `GET` | `/api/auth/me` | Return the current account |
| `POST` | `/api/documents` | Upload a PDF or DOCX |
| `GET` | `/api/documents` | List the current user's documents |
| `GET` | `/api/documents/:id` | Read processing status and metadata |
| `GET` | `/api/documents/:id/text` | Read extracted page text |
| `POST` | `/api/documents/:id/chat` | Ask a question about a ready document |
| `GET` | `/api/documents/:id/messages` | Read chat history |
| `DELETE` | `/api/documents/:id` | Delete document and related records |

## Things to know before using it

- Uploaded files are processed in server memory. Extracted text and chat history are stored in MongoDB Atlas; Gemini receives text for embeddings and answer generation. Avoid uploading sensitive documents unless you have reviewed the providers' data policies.
- Authentication and owner filters protect app routes; keep `JWT_SECRET`, database credentials, and Gemini keys out of Git.
- Prompt instructions treat retrieved document text as untrusted data. This reduces prompt-injection risk; it cannot guarantee that a model will always behave correctly.
- Scanned/image-only PDFs need OCR, which is not implemented. DOCX page numbers are approximate because DOCX extraction does not preserve printed pagination.
- Ingestion runs in the API process. A process restart can interrupt an active job; a durable queue is a future improvement.
- Chat requires the Atlas Vector Search index described above.

## Project layout

```text
client/                  React app, pages, components, tests
server/                  Express API, models, routes, services, tests
docs/                    Architecture and resume notes
scripts/dev.js            Starts and stops client + server together
.github/workflows/ci.yml  Test and build workflow
```

## What I would improve next

- Move ingestion to a durable job queue with retries and progress tracking.
- Add OCR for scanned PDFs and preserve true DOCX pagination where possible.
- Add hybrid keyword + vector retrieval and a relevance evaluation set.
- Add request tracing, structured logs, and operational metrics.
- Add integration tests against an ephemeral MongoDB-compatible test database.

## License

No license is included yet. Choose a license before inviting others to reuse or redistribute this code.
