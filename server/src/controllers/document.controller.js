// Document business logic. Every route here is mounted behind
// requireAuth (see document.routes.js), and every lookup filters by
// userId so one user can never see or touch another user's documents —
// a mismatched owner returns 404, not 403, so we don't even reveal
// that the document exists.

import mongoose from "mongoose";

import { Document } from "../models/Document.js";
import { DocumentPage } from "../models/DocumentPage.js";
import { Chunk } from "../models/Chunk.js";
import { Message } from "../models/Message.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ingestDocument } from "../services/ingestion.js";

async function findOwnedDocument(documentId, userId) {
  if (!mongoose.isValidObjectId(documentId)) {
    throw new AppError("Document not found", 404);
  }

  const document = await Document.findOne({ _id: documentId, userId });
  if (!document) {
    throw new AppError("Document not found", 404);
  }
  return document;
}

export const uploadDocument = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError("No file uploaded. Attach a file under the 'file' field.", 400);
  }
  if (req.file.size === 0) {
    throw new AppError("The uploaded file is empty.", 400);
  }

  const document = await Document.create({
    userId: req.userId,
    filename: req.file.originalname,
    mimeType: req.file.mimetype,
    sizeBytes: req.file.size,
    status: "processing",
  });

  // Respond immediately — ingestion runs in the background. The client
  // polls GET /documents/:id until status is "ready" or "failed".
  res.status(202).json({ document });

  ingestDocument({
    documentId: document.id,
    userId: req.userId,
    buffer: req.file.buffer,
    mimeType: req.file.mimetype,
  }).catch((err) => {
    // ingestDocument already handles its own errors internally (marks
    // the document "failed"); this is just a last-resort safety net.
    // eslint-disable-next-line no-console
    console.error(`[document.controller] Unhandled ingestion error:`, err);
  });
});

export const listDocuments = asyncHandler(async (req, res) => {
  const documents = await Document.find({ userId: req.userId }).sort({ createdAt: -1 });
  res.status(200).json({ documents });
});

export const getDocument = asyncHandler(async (req, res) => {
  const document = await findOwnedDocument(req.params.id, req.userId);
  res.status(200).json({ document });
});

export const getDocumentText = asyncHandler(async (req, res) => {
  const document = await findOwnedDocument(req.params.id, req.userId);

  const pages = await DocumentPage.find({ documentId: document.id })
    .sort({ page: 1 })
    .select("page text");

  res.status(200).json({ pages });
});

export const deleteDocument = asyncHandler(async (req, res) => {
  const document = await findOwnedDocument(req.params.id, req.userId);

  // Delete child records before the document itself, and in parallel —
  // order between these three doesn't matter since nothing else
  // references them. If the document delete below failed after these
  // succeeded, we'd have an orphaned Document with no pages/chunks/
  // messages, which is a safe failure mode (it'd just look empty, not
  // corrupt) rather than an orphaned Chunk/Message with no owning
  // Document.
  await Promise.all([
    DocumentPage.deleteMany({ documentId: document.id }),
    Chunk.deleteMany({ documentId: document.id }),
    Message.deleteMany({ documentId: document.id }),
  ]);
  await Document.deleteOne({ _id: document.id });

  res.status(200).json({ ok: true });
});
