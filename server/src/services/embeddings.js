// Embedding provider wrapper — Google Gemini (gemini-embedding-001).
// Kept as a standalone module so swapping providers later only means
// rewriting this one file (and updating EMBEDDING_* env vars), not
// touching chunker.js, ingestion.js, or retrieval.js.
//
// API reference: https://ai.google.dev/api/embeddings
// Free tier: no credit card required, rate-limited to 1,500 requests/day
// (get a key at https://aistudio.google.com/apikey).
//
// Two task types are used deliberately: RETRIEVAL_DOCUMENT for chunks
// at indexing time, RETRIEVAL_QUERY for the user's question at search
// time. Gemini optimizes these differently — using the matching type
// on each side measurably improves retrieval quality over using the
// same type for both.

import { GoogleGenAI } from "@google/genai";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

// Gemini's default output is a 3072-dim vector, pre-normalized to unit
// length. Requesting a smaller `outputDimensionality` (we default to
// 768 — Google's own docs call this "excellent balance of quality and
// efficiency", ~0.3% quality loss vs the full 3072) truncates that
// vector via Matryoshka Representation Learning, and Google's docs say
// truncated vectors must be re-normalized before use. We normalize
// unconditionally here — it's a no-op at 3072 dims, and it means we
// can index Atlas with the cheaper `dotProduct` similarity metric
// instead of `cosine` (MongoDB's own recommendation for normalized
// vectors — see the Atlas index definition in README.md).
function normalize(vector) {
  const magnitude = Math.sqrt(vector.reduce((sum, v) => sum + v * v, 0));
  if (magnitude === 0) return vector;
  return vector.map((v) => v / magnitude);
}

// How many texts to send per API call. Gemini's free tier is
// rate-limited (1,500 requests/day); keeping batches modest and
// spacing them out (see BATCH_DELAY_MS) avoids bursting through
// per-minute limits on a big document. Tune both for your quota.
const BATCH_SIZE = 20;
const BATCH_DELAY_MS = 150;

let cachedClient = null;

function getClient() {
  if (!env.embeddingApiKey) {
    throw new AppError(
      "Embedding provider not configured. Set EMBEDDING_API_KEY in server/.env " +
        "(get a free key at https://aistudio.google.com/apikey).",
      500
    );
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey: env.embeddingApiKey });
  }
  return cachedClient;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function embedBatch(texts, taskType) {
  if (texts.length === 0) return [];

  const ai = getClient();
  const vectors = [];

  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE);

    const response = await ai.models.embedContent({
      model: env.embeddingModel,
      contents: batch,
      config: {
        taskType,
        outputDimensionality: env.embeddingDimensions,
      },
    });

    vectors.push(...response.embeddings.map((e) => normalize(e.values)));

    if (i + BATCH_SIZE < texts.length) {
      await sleep(BATCH_DELAY_MS);
    }
  }

  return vectors;
}

// Embed a batch of document chunks at ingestion time.
export async function embedChunks(texts) {
  return embedBatch(texts, "RETRIEVAL_DOCUMENT");
}

// Embed a single user question at query time.
export async function embedQuery(text) {
  const [vector] = await embedBatch([text], "RETRIEVAL_QUERY");
  return vector;
}
