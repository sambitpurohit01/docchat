// One row per page of extracted text for a document. Kept as its own
// collection (rather than an array field on Document) so a large
// document doesn't blow past MongoDB's 16MB document size limit.

import mongoose from "mongoose";

const documentPageSchema = new mongoose.Schema({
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
  text: { type: String, required: true },
});

documentPageSchema.index({ documentId: 1, page: 1 });

documentPageSchema.set("toJSON", {
  transform: (doc, ret) => {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const DocumentPage = mongoose.model("DocumentPage", documentPageSchema);
