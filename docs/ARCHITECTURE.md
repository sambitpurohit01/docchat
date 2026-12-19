# Architecture

## System boundary

The browser handles the UI, JWT storage, and read-aloud. The Express API validates requests, enforces account ownership, coordinates document ingestion and retrieval, and calls MongoDB Atlas and Gemini. MongoDB stores application records and vectors; Atlas Vector Search performs similarity retrieval.

```mermaid
sequenceDiagram
  actor User
  participant UI as React client
  participant API as Express API
  participant DB as MongoDB Atlas
  participant Emb as Gemini Embeddings
  participant Search as Atlas Vector Search
  participant LLM as Gemini LLM

  User->>UI: Upload PDF/DOCX
  UI->>API: POST /api/documents + JWT
  API->>DB: Save document (processing)
  API-->>UI: 202 Accepted + document ID
  API->>API: Extract pages and create chunks
  API->>Emb: Embed document chunks
  Emb-->>API: 768-dimensional vectors
  API->>DB: Save pages and chunks
  API->>DB: Set status ready

  User->>UI: Ask question
  UI->>API: POST /documents/:id/chat + JWT
  API->>DB: Verify document ownership and status
  API->>Emb: Embed question
  Emb-->>API: Query vector
  API->>Search: Top 5, filtered by documentId + userId
  Search-->>API: Relevant page chunks
  API->>LLM: Question + retrieved context
  LLM-->>API: Grounded answer
  API->>DB: Save question, answer, and sources
  API-->>UI: Answer + page citations
```

## Data model

| Collection | Main fields | Reason |
|---|---|---|
| `users` | normalized email, bcrypt password hash, creation time | Accounts; password hash is excluded from ordinary queries and JSON. |
| `documents` | owner, filename, MIME type, size, page count, status, error message | Upload metadata and asynchronous processing state. |
| `documentpages` | document, owner, page number, extracted text | Reader view and true PDF page citations. |
| `chunks` | document, owner, page, chunk index, text, embedding | Atlas vector search and answer sources. Embeddings are excluded from normal reads. |
| `messages` | document, owner, role, content, source snippets, creation time | Persistent conversation history and citations. |

Every document route is behind `requireAuth`. Queries that read a document filter by both its ID and the authenticated `userId`. Vector search applies both values as pre-filters, keeping another user's chunks out of the candidate set.

## Ingestion details

- Multer stores upload bytes in memory and caps files at 10 MB.
- PDF extraction preserves page numbers using `pdf-parse`'s page render hook.
- DOCX extraction returns continuous text. The app creates approximate 3,000-character pages because DOCX extraction does not expose reliable printed page boundaries.
- A document with fewer than 20 readable characters is marked `failed`; scanned PDF OCR is not implemented.
- Each page is chunked separately at about 800 characters with 120 characters of overlap. Overlap helps retain context across chunk boundaries; page boundaries stay intact for citations.
- Gemini embeddings use `RETRIEVAL_DOCUMENT` during ingestion and `RETRIEVAL_QUERY` during search. Vectors are normalized to unit length and the Atlas index uses dot product.
- The document becomes `ready` after its chunks and vectors are saved. Chat rejects documents that are still processing or failed.

## API map

| Method | Route | Access | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Process and database health. |
| `POST` | `/api/auth/register` | Public, rate-limited | Validate account, hash password, return JWT. |
| `POST` | `/api/auth/login` | Public, rate-limited | Verify password and return JWT. |
| `GET` | `/api/auth/me` | JWT | Current account. |
| `POST` | `/api/documents` | JWT, rate-limited | Validate and accept a PDF/DOCX upload. |
| `GET` | `/api/documents` | JWT | Current user's documents. |
| `GET` | `/api/documents/:id` | JWT | Owned document metadata/status. |
| `GET` | `/api/documents/:id/text` | JWT | Extracted pages. |
| `POST` | `/api/documents/:id/chat` | JWT, rate-limited | Grounded answer and source snippets. |
| `GET` | `/api/documents/:id/messages` | JWT | Conversation history. |
| `DELETE` | `/api/documents/:id` | JWT | Delete document, pages, chunks, and messages. |

## Trade-offs and next steps

The in-process ingestion function keeps the MVP understandable and avoids queue setup, but a server restart can interrupt work. A durable queue with retries and idempotency would improve reliability. The current retrieval is vector-only and returns five chunks; hybrid retrieval, reranking, and a labeled evaluation set would help measure answer quality. The prompt treats document text as untrusted data, which reduces prompt-injection risk but cannot remove it entirely.
