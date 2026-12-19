// One row per chunk of a document, with its embedding vector. Queried
// via Atlas Vector Search ($vectorSearch) in retrieval.js (M5), filtered
// by documentId and userId so one user's search never surfaces another
// user's chunks. See README.md for the Atlas vector index definition
// this collection needs.

import mongoose from "mongoose";

const chunkSchema = new mongoose.Schema({
  documentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Document",
    required: true,
    index: true,
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  page: { type: Number, required: true },
  chunkIndex: { type: Number, required: true },
  text: { type: String, required: true },
  // Excluded from query results by default (select: false) — it's a
  // 768-number array that the client never needs to see. Retrieval
  // code that actually needs it calls .select("+embedding").
  embedding: {
    type: [Number],
    required: true,
    select: false,
  },
});

chunkSchema.set("toJSON", {
  transform: (doc, ret) => {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Chunk = mongoose.model("Chunk", chunkSchema);
