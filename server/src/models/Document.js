// Represents one uploaded file and its processing status. Page text
// lives in DocumentPage (kept separate to avoid oversized documents),
// and chunk embeddings live in Chunk (added in M4).

import mongoose from "mongoose";

const documentSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  filename: { type: String, required: true },
  mimeType: { type: String, required: true },
  sizeBytes: { type: Number, required: true },
  pageCount: { type: Number, default: 0 },
  status: {
    type: String,
    enum: ["processing", "ready", "failed"],
    default: "processing",
    index: true,
  },
  errorMessage: { type: String },
  createdAt: { type: Date, default: Date.now },
});

documentSchema.set("toJSON", {
  transform: (doc, ret) => {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Document = mongoose.model("Document", documentSchema);
