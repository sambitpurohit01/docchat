// Runs the $vectorSearch aggregation against the `chunks` collection.
// Requires the Atlas Vector Search index described in README.md
// ("chunks_vector_index") to exist — if it doesn't, this call throws
// (caught by the chat controller and surfaced as a 500 with a clear
// message, not a generic crash).
//
// documentId/userId are passed to $vectorSearch's own `filter` option
// rather than a separate $match stage — Atlas applies this filter
// *before* the vector scan (using the two "filter" fields in the index
// definition), which is both faster and, more importantly, means one
// user's chunks are never even considered as candidates for another
// user's search.

import mongoose from "mongoose";
import { Chunk } from "../models/Chunk.js";

export const VECTOR_INDEX_NAME = "chunks_vector_index";
const RESULT_LIMIT = 5;
// Atlas recommends numCandidates be at least ~20x limit for good
// recall on an approximate nearest-neighbor search.
const NUM_CANDIDATES = 100;

export async function retrieveRelevantChunks({ documentId, userId, queryVector }) {
  const results = await Chunk.aggregate([
    {
      $vectorSearch: {
        index: VECTOR_INDEX_NAME,
        path: "embedding",
        queryVector,
        numCandidates: NUM_CANDIDATES,
        limit: RESULT_LIMIT,
        filter: {
          documentId: new mongoose.Types.ObjectId(documentId),
          userId: new mongoose.Types.ObjectId(userId),
        },
      },
    },
    {
      // Never return the raw embedding vector to the caller — it's
      // large and the chat controller only needs page + text.
      $project: {
        _id: 0,
        page: 1,
        text: 1,
        score: { $meta: "vectorSearchScore" },
      },
    },
  ]);

  return results;
}
