// One row per chat turn (both the user's question and the assistant's
// answer are separate Message rows, role-tagged) so the full history
// can be reloaded and displayed in order.

import mongoose from "mongoose";

const sourceSchema = new mongoose.Schema(
  {
    page: { type: Number, required: true },
    snippet: { type: String, required: true },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema({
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
  role: {
    type: String,
    enum: ["user", "assistant"],
    required: true,
  },
  content: { type: String, required: true },
  // Only populated on assistant messages.
  sources: { type: [sourceSchema], default: [] },
  createdAt: { type: Date, default: Date.now },
});

messageSchema.set("toJSON", {
  transform: (doc, ret) => {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Message = mongoose.model("Message", messageSchema);
