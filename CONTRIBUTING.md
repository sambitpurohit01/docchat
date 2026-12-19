# Contributing

Thanks for helping improve DocChat.

## Local setup

1. Use Node.js 24 and npm.
2. Copy `server/.env.example` to `server/.env` and `client/.env.example` to `client/.env`.
3. Configure MongoDB Atlas, a JWT secret, Gemini API keys, and the Atlas Vector Search index described in the README.
4. Run `npm run setup`, then `npm run dev` from the repository root.

## Before opening a pull request

```bash
npm test
npm run build
```

Keep API keys and database credentials out of commits. Add tests when changing authentication, document ownership, ingestion, chunking, retrieval, or client error handling. Describe any required environment changes in the README and update the architecture notes when the request flow changes.
