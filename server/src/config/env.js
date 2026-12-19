// Loads and validates environment variables once, at startup.
// Any other file that needs an env var should import it from here
// (import { env } from "../config/env.js") rather than reading
// process.env directly — that way every required variable is checked
// in one place, and the app fails fast with a clear message instead
// of crashing later with a confusing error.

import dotenv from "dotenv";

dotenv.config();

// Variables that MUST be set for the server to run at all in M1.
// (LLM_API_KEY etc. will be added to this list once M4/M5 need them.)
const REQUIRED_VARS = ["MONGODB_URI", "JWT_SECRET"];

function validateEnv() {
  const missing = REQUIRED_VARS.filter((key) => !process.env[key]);

  if (missing.length > 0) {
    // eslint-disable-next-line no-console
    console.error(
      `\n[env] Missing required environment variable(s): ${missing.join(", ")}\n` +
        `[env] Copy server/.env.example to server/.env and fill these in, then restart.\n`
    );
    process.exit(1);
  }
}

validateEnv();

export const env = {
  port: process.env.PORT || 5000,
  nodeEnv: process.env.NODE_ENV || "development",
  mongodbUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",

  // Not in REQUIRED_VARS above on purpose: the server still boots and
  // auth/health/document-listing all work without these. Only
  // uploading a *new* document actually needs them — embeddings.js
  // checks for embeddingApiKey itself and fails that one document
  // (status "failed") with a clear message, rather than crashing the
  // whole server for a dev who hasn't set this up yet.
  embeddingApiKey: process.env.EMBEDDING_API_KEY,
  embeddingModel: process.env.EMBEDDING_MODEL || "gemini-embedding-001",
  embeddingDimensions: Number(process.env.EMBEDDING_DIMENSIONS) || 768,

  // Same reasoning as the embedding vars above: not required at
  // startup. llm.js checks for llmApiKey itself and returns a clear
  // 500 (caught by the chat controller) rather than crashing the server.
  llmApiKey: process.env.LLM_API_KEY,
  llmModel: process.env.LLM_MODEL || "gemini-2.5-flash",
};
