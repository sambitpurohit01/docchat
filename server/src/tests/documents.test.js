import { describe, it, expect, beforeEach } from "@jest/globals";
import request from "supertest";
import jwt from "jsonwebtoken";

import { createApp } from "../app.js";
import { Document } from "../models/Document.js";
import { DocumentPage } from "../models/DocumentPage.js";
import { Chunk } from "../models/Chunk.js";
import { Message } from "../models/Message.js";
import { toId, installDocumentMock, installDocumentPageMock, installChunkMock, installMessageMock } from "./testUtils.js";

const app = createApp();
const JWT_SECRET = "test-jwt-secret-do-not-use-in-production"; // matches setupEnv.js

function tokenFor(userId) {
  return jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: "1h" });
}

describe("Document routes", () => {
  let documentsStore, pagesStore, chunksStore, messagesStore;
  let aliceId, bobId, aliceToken, bobToken;

  beforeEach(() => {
    documentsStore = new Map();
    pagesStore = [];
    chunksStore = [];
    messagesStore = [];

    installDocumentMock(Document, documentsStore);
    installDocumentPageMock(DocumentPage, pagesStore);
    installChunkMock(Chunk, chunksStore);
    installMessageMock(Message, messagesStore);

    aliceId = toId().toString();
    bobId = toId().toString();
    aliceToken = tokenFor(aliceId);
    bobToken = tokenFor(bobId);
  });

  describe("auth protection", () => {
    it("rejects GET /documents with no token", async () => {
      const res = await request(app).get("/api/documents");
      expect(res.status).toBe(401);
    });

    it("rejects POST /documents with no token", async () => {
      const res = await request(app).post("/api/documents");
      expect(res.status).toBe(401);
    });

    it("rejects GET /documents/:id with no token", async () => {
      const res = await request(app).get(`/api/documents/${toId()}`);
      expect(res.status).toBe(401);
    });

    it("rejects DELETE /documents/:id with no token", async () => {
      const res = await request(app).delete(`/api/documents/${toId()}`);
      expect(res.status).toBe(401);
    });

    it("rejects POST /documents/:id/chat with no token", async () => {
      const res = await request(app)
        .post(`/api/documents/${toId()}/chat`)
        .send({ question: "test" });
      expect(res.status).toBe(401);
    });
  });

  describe("ownership isolation", () => {
    async function seedAliceDocument(status = "ready") {
      return Document.create({
        userId: aliceId,
        filename: "alices-file.pdf",
        mimeType: "application/pdf",
        sizeBytes: 1000,
        status,
        pageCount: 1,
      });
    }

    it("a user cannot GET another user's document (404, not 403 — doesn't reveal existence)", async () => {
      const doc = await seedAliceDocument();
      const res = await request(app)
        .get(`/api/documents/${doc.id}`)
        .set("Authorization", `Bearer ${bobToken}`);
      expect(res.status).toBe(404);
    });

    it("the owner CAN GET their own document", async () => {
      const doc = await seedAliceDocument();
      const res = await request(app)
        .get(`/api/documents/${doc.id}`)
        .set("Authorization", `Bearer ${aliceToken}`);
      expect(res.status).toBe(200);
      expect(res.body.document.filename).toBe("alices-file.pdf");
    });

    it("a user cannot GET another user's document text", async () => {
      const doc = await seedAliceDocument();
      const res = await request(app)
        .get(`/api/documents/${doc.id}/text`)
        .set("Authorization", `Bearer ${bobToken}`);
      expect(res.status).toBe(404);
    });

    it("a user cannot DELETE another user's document", async () => {
      const doc = await seedAliceDocument();
      const res = await request(app)
        .delete(`/api/documents/${doc.id}`)
        .set("Authorization", `Bearer ${bobToken}`);
      expect(res.status).toBe(404);
      // Confirm it's still there afterward.
      expect(documentsStore.has(doc.id)).toBe(true);
    });

    it("a user cannot chat with another user's document", async () => {
      const doc = await seedAliceDocument();
      const res = await request(app)
        .post(`/api/documents/${doc.id}/chat`)
        .set("Authorization", `Bearer ${bobToken}`)
        .send({ question: "What is this about?" });
      expect(res.status).toBe(404);
    });

    it("a user's own document list never includes another user's documents", async () => {
      await seedAliceDocument();
      const res = await request(app)
        .get("/api/documents")
        .set("Authorization", `Bearer ${bobToken}`);
      expect(res.status).toBe(200);
      expect(res.body.documents).toEqual([]);
    });

    it("chatting with a document that isn't ready yet is rejected", async () => {
      const doc = await seedAliceDocument("processing");
      const res = await request(app)
        .post(`/api/documents/${doc.id}/chat`)
        .set("Authorization", `Bearer ${aliceToken}`)
        .send({ question: "test" });
      expect(res.status).toBe(400);
    });
  });

  describe("cascade delete", () => {
    it("DELETE removes the document and all its pages, chunks, and messages", async () => {
      const doc = await Document.create({
        userId: aliceId,
        filename: "test.pdf",
        mimeType: "application/pdf",
        sizeBytes: 500,
        status: "ready",
      });
      await DocumentPage.insertMany([{ documentId: doc.id, userId: aliceId, page: 1, text: "hi" }]);
      await Chunk.insertMany([
        { documentId: doc.id, userId: aliceId, page: 1, chunkIndex: 0, text: "hi", embedding: [0.1] },
      ]);
      await Message.create({ documentId: doc.id, userId: aliceId, role: "user", content: "hi" });

      expect(pagesStore.length).toBe(1);
      expect(chunksStore.length).toBe(1);
      expect(messagesStore.length).toBe(1);

      const res = await request(app)
        .delete(`/api/documents/${doc.id}`)
        .set("Authorization", `Bearer ${aliceToken}`);

      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
      expect(documentsStore.has(doc.id)).toBe(false);
      expect(pagesStore.length).toBe(0);
      expect(chunksStore.length).toBe(0);
      expect(messagesStore.length).toBe(0);
    });
  });

  describe("chat input validation", () => {
    it("rejects an empty question", async () => {
      const doc = await Document.create({
        userId: aliceId,
        filename: "test.pdf",
        mimeType: "application/pdf",
        sizeBytes: 500,
        status: "ready",
      });
      const res = await request(app)
        .post(`/api/documents/${doc.id}/chat`)
        .set("Authorization", `Bearer ${aliceToken}`)
        .send({ question: "" });
      expect(res.status).toBe(400);
    });

    it("rejects a question over 1000 characters", async () => {
      const doc = await Document.create({
        userId: aliceId,
        filename: "test.pdf",
        mimeType: "application/pdf",
        sizeBytes: 500,
        status: "ready",
      });
      const res = await request(app)
        .post(`/api/documents/${doc.id}/chat`)
        .set("Authorization", `Bearer ${aliceToken}`)
        .send({ question: "a".repeat(1001) });
      expect(res.status).toBe(400);
    });
  });
});
