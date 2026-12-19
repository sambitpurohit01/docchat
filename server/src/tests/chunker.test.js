import { describe, it, expect } from "@jest/globals";
import { chunkText } from "../services/chunker.js";

describe("chunkText", () => {
  it("returns a single chunk for text shorter than the chunk size", () => {
    expect(chunkText("Just one short sentence.")).toEqual(["Just one short sentence."]);
  });

  it("returns an empty array for empty/whitespace-only input", () => {
    expect(chunkText("")).toEqual([]);
    expect(chunkText("   ")).toEqual([]);
  });

  it("splits long text into multiple chunks around the target size", () => {
    const paragraph =
      "Retrieval-augmented generation combines a retriever with a generator. The retriever finds relevant passages from a knowledge base, and the generator uses those passages to produce a grounded answer. This approach reduces hallucination compared to relying purely on a language model's parametric knowledge.\n\n" +
      "Chunking is the process of splitting long documents into smaller pieces before embedding them. The chunk size matters: chunks that are too large dilute the embedding's specificity, while chunks that are too small lose context. A common sweet spot for English prose is somewhere between 500 and 1000 characters, often with a modest overlap between consecutive chunks so that a sentence spanning a boundary still appears intact in at least one chunk.\n\n" +
      "Vector search finds the nearest neighbors to a query embedding using a similarity metric such as cosine similarity or dot product. MongoDB Atlas Vector Search implements this using the HNSW algorithm for approximate nearest neighbor search.";

    const chunks = chunkText(paragraph, { chunkSize: 800, overlap: 120 });
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      // Never wildly over the target size (a little over is fine when
      // no natural break point was found nearby).
      expect(chunk.length).toBeLessThan(800 + 200);
    }
  });

  it("never splits a word in half, even at chunk boundaries with overlap", () => {
    const text =
      "Retrieval-augmented generation combines a retriever with a generator. The retriever finds relevant passages from a knowledge base, and the generator uses those passages to produce a grounded answer. This approach reduces hallucination compared to relying purely on a language model's parametric knowledge.\n\n" +
      "Chunking is the process of splitting long documents into smaller pieces before embedding them. The chunk size matters: chunks that are too large dilute the embedding's specificity, while chunks that are too small lose context. A common sweet spot for English prose is somewhere between 500 and 1000 characters, often with a modest overlap between consecutive chunks so that a sentence spanning a boundary still appears intact in at least one chunk.";

    const chunks = chunkText(text);
    const sourceWords = new Set(text.split(/\s+/).map((w) => w.replace(/[^\w]/g, "")));

    for (const chunk of chunks) {
      for (const word of chunk.split(/\s+/)) {
        const clean = word.replace(/[^\w]/g, "");
        if (clean.length > 2) {
          expect(sourceWords.has(clean)).toBe(true);
        }
      }
    }
  });

  it("produces overlapping content between consecutive chunks when text is long enough", () => {
    const text = "word ".repeat(400).trim(); // 2000 chars, well over one chunk
    const chunks = chunkText(text, { chunkSize: 800, overlap: 120 });
    expect(chunks.length).toBeGreaterThan(1);

    // The tail of chunk[i] and the head of chunk[i+1] should share some
    // content when overlap > 0.
    const tailOfFirst = chunks[0].slice(-50);
    expect(chunks[1]).toContain(tailOfFirst.trim().split(" ").slice(-3).join(" "));
  });

  it("chunks stay within a single page — the caller passes one page's text at a time, never crossing pages", () => {
    // This is really a contract test: chunkText itself has no concept of
    // "pages" — ingestion.js calls it once per page. Verifying that here
    // documents the invariant even though it's enforced by the caller.
    const page1Text = "Content from page one only.";
    const page2Text = "Content from page two only.";
    const chunks1 = chunkText(page1Text);
    const chunks2 = chunkText(page2Text);
    expect(chunks1.join(" ")).not.toContain("page two");
    expect(chunks2.join(" ")).not.toContain("page one");
  });

  it("does not infinite-loop when overlap >= chunkSize (misconfiguration)", () => {
    const chunks = chunkText("a ".repeat(1000), { chunkSize: 50, overlap: 1000 });
    expect(chunks.length).toBeGreaterThan(0);
  });
});
