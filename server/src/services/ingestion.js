// Orchestrates what happens after a file is uploaded. Runs in the
// background (fired-and-forgotten by the controller, not awaited) so
// the upload request can return 202 immediately.
//
// Pipeline: extract text per page -> save DocumentPage rows -> chunk
// each page's text -> embed the chunks -> save Chunk rows -> mark the
// document "ready". A document only becomes "ready" once its chunks
// are actually searchable, so the chat endpoint (M5) never sees a
// "ready" document with nothing indexed for it.

import { Document } from "../models/Document.js";
import { DocumentPage } from "../models/DocumentPage.js";
import { Chunk } from "../models/Chunk.js";
import { extractPages } from "./extractText.js";
import { chunkText } from "./chunker.js";
import { embedChunks } from "./embeddings.js";

// If the extracted text is shorter than this, we treat the file as
// having no readable text (most likely a scanned/image-only PDF).
const MIN_READABLE_CHARS = 20;

export async function ingestDocument({ documentId, userId, buffer, mimeType }) {
  try {
    const pages = await extractPages(buffer, mimeType);
    const totalChars = pages.reduce((sum, p) => sum + p.text.length, 0);

    if (totalChars < MIN_READABLE_CHARS) {
      await Document.findByIdAndUpdate(documentId, {
        status: "failed",
        errorMessage: "No readable text found. Scanned PDFs are not supported yet.",
      });
      return;
    }

    if (pages.length > 0) {
      await DocumentPage.insertMany(
        pages.map((p) => ({
          documentId,
          userId,
          page: p.page,
          text: p.text,
        }))
      );
    }

    // Chunk each page independently (chunks never cross a page
    // boundary, so every chunk's page-number citation is unambiguous),
    // then embed all chunks for the whole document in batches.
    const chunkRecords = [];
    for (const p of pages) {
      for (const text of chunkText(p.text)) {
        chunkRecords.push({ page: p.page, text });
      }
    }

    if (chunkRecords.length > 0) {
      const embeddings = await embedChunks(chunkRecords.map((c) => c.text));
      await Chunk.insertMany(
        chunkRecords.map((c, i) => ({
          documentId,
          userId,
          page: c.page,
          chunkIndex: i,
          text: c.text,
          embedding: embeddings[i],
        }))
      );
    }

    await Document.findByIdAndUpdate(documentId, {
      pageCount: pages.length,
      status: "ready",
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error(`[ingestion] Failed to process document ${documentId}:`, err);
    await Document.findByIdAndUpdate(documentId, {
      status: "failed",
      errorMessage: "Something went wrong while processing this file.",
    }).catch(() => {
      // If even this update fails, there's nothing more we can do —
      // the document will stay stuck in "processing", which is visible
      // in the UI and logs.
    });
  }
}
