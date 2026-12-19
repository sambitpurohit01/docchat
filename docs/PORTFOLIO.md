# Resume notes for DocChat

Use these bullets as a starting point. Keep only the details you understand well enough to explain in an interview.

## Resume-ready project summary

**DocChat — document Q&A with citations** | React, Node.js, Express, MongoDB Atlas Vector Search, Gemini

- Built a full-stack document assistant that lets authenticated users upload PDF/DOCX files, ask questions, and receive answers with page-level source citations.
- Implemented an asynchronous ingestion pipeline with page-aware extraction, overlapping text chunks, 768-dimensional Gemini embeddings, and owner-filtered Atlas Vector Search retrieval.
- Added JWT authentication, bcrypt password hashing, per-user document isolation, a 10 MB upload limit, rate-limited API routes, and persistent chat history.
- Created a read-aloud reader with sentence highlighting, page navigation, playback controls, and live captions using the browser Web Speech API.

## 30-second project pitch

> DocChat lets me upload a PDF or Word document, ask a question, and trace the answer back to its source pages. It extracts the text, splits it into page-aware chunks, and uses Gemini embeddings with Atlas Vector Search to find relevant passages. Gemini writes an answer from those passages, and the app keeps the citations with the chat history. The reader can also speak the extracted text aloud. Right now, ingestion runs inside the API process, so moving it to a durable queue is the next improvement I would make.

## Topics to be ready to explain

- REST APIs, JWT authentication, password hashing, and per-user authorization.
- MongoDB document modeling, indexing, and ownership filters.
- Retrieval-augmented generation: chunking, embeddings, vector similarity, context assembly, and citations.
- Asynchronous processing and polling with `processing`, `ready`, and `failed` states.
- File upload constraints and document parsing trade-offs.
- React state, optimistic chat UI, error rollback, accessibility, and browser speech synthesis.
- Prompt injection as a risk boundary and why prompt wording is only mitigation.
- Scaling ideas: durable queues, hybrid retrieval, reranking, observability, OCR, and evaluation.

## Current limitations

- Scanned PDF OCR is not implemented.
- DOCX page citations use approximate text segments, not printed pages.
- Ingestion runs in the API process and can be interrupted by a restart.
- Full RAG needs a configured Atlas Vector Search index and Gemini API access.
- The included tests mock Mongoose; they do not replace integration tests against a real database.
