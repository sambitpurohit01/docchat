// Chat business logic: POST /:id/chat (ask a question, get a grounded
// answer) and GET /:id/messages (load history). Both routes confirm
// document ownership the same way document.controller.js does.

import mongoose from "mongoose";
import { z } from "zod";

import { Document } from "../models/Document.js";
import { Message } from "../models/Message.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { embedQuery } from "../services/embeddings.js";
import { retrieveRelevantChunks } from "../services/retrieval.js";
import { generateAnswer } from "../services/llm.js";
import { buildUserMessage } from "../config/prompts.js";

export const chatSchema = z.object({
  question: z
    .string()
    .trim()
    .min(1, "Question is required")
    .max(1000, "Question must be 1000 characters or fewer"),
});

// How much of a retrieved chunk to show as a "source" snippet in the
// response — enough to recognize the passage, short enough to skim.
const SNIPPET_LENGTH = 150;
const NO_MATCH_ANSWER = "I couldn't find that in this document.";

async function findReadyOwnedDocument(documentId, userId) {
  if (!mongoose.isValidObjectId(documentId)) {
    throw new AppError("Document not found", 404);
  }

  const document = await Document.findOne({ _id: documentId, userId });
  if (!document) {
    throw new AppError("Document not found", 404);
  }
  if (document.status !== "ready") {
    throw new AppError(
      document.status === "processing"
        ? "This document is still processing. Try again once it's ready."
        : "This document failed to process and can't be chatted with.",
      400
    );
  }
  return document;
}

function toSnippet(text) {
  const trimmed = text.trim();
  return trimmed.length > SNIPPET_LENGTH
    ? `${trimmed.slice(0, SNIPPET_LENGTH).trim()}…`
    : trimmed;
}

export const postChat = asyncHandler(async (req, res) => {
  const documentId = req.params.id;
  const { question } = req.body;

  await findReadyOwnedDocument(documentId, req.userId);

  const queryVector = await embedQuery(question);
  const chunks = await retrieveRelevantChunks({
    documentId,
    userId: req.userId,
    queryVector,
  });

  let answer;
  let sources;

  if (chunks.length === 0) {
    // Don't even call the LLM if we retrieved nothing — there's no
    // context it could possibly answer from.
    answer = NO_MATCH_ANSWER;
    sources = [];
  } else {
    const userMessage = buildUserMessage(chunks, question);
    answer = await generateAnswer(userMessage);
    sources = chunks.map((c) => ({ page: c.page, snippet: toSnippet(c.text) }));
  }

  await Message.create({
    documentId,
    userId: req.userId,
    role: "user",
    content: question,
  });
  await Message.create({
    documentId,
    userId: req.userId,
    role: "assistant",
    content: answer,
    sources,
  });

  res.status(200).json({ answer, sources });
});

export const getMessages = asyncHandler(async (req, res) => {
  const documentId = req.params.id;

  if (!mongoose.isValidObjectId(documentId)) {
    throw new AppError("Document not found", 404);
  }
  const document = await Document.findOne({ _id: documentId, userId: req.userId });
  if (!document) {
    throw new AppError("Document not found", 404);
  }

  const messages = await Message.find({ documentId }).sort({ createdAt: 1 });
  res.status(200).json({ messages });
});
