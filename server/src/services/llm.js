// LLM provider wrapper — Google Gemini (gemini-2.5-flash by default).
// Kept standalone, same reasoning as embeddings.js: swapping providers
// later means rewriting this one file, not touching chat.controller.js.
//
// API reference: https://ai.google.dev/api/generate-content

import { GoogleGenAI } from "@google/genai";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { SYSTEM_PROMPT } from "../config/prompts.js";

let cachedClient = null;

function getClient() {
  if (!env.llmApiKey) {
    throw new AppError(
      "LLM provider not configured. Set LLM_API_KEY in server/.env " +
        "(get a free key at https://aistudio.google.com/apikey).",
      500
    );
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey: env.llmApiKey });
  }
  return cachedClient;
}

// userMessage is the full "Context:\n...\n\nQuestion: ..." string built
// by buildUserMessage() in config/prompts.js.
export async function generateAnswer(userMessage) {
  const ai = getClient();

  const response = await ai.models.generateContent({
    model: env.llmModel,
    contents: userMessage,
    config: {
      systemInstruction: SYSTEM_PROMPT,
    },
  });

  return response.text.trim();
}
