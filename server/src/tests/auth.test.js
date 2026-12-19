import { describe, it, expect, beforeEach } from "@jest/globals";
import request from "supertest";

import { createApp } from "../app.js";
import { User } from "../models/User.js";
import { installUserMock } from "./testUtils.js";

const app = createApp();

describe("Auth", () => {
  let userStore;

  beforeEach(() => {
    userStore = new Map();
    installUserMock(User, userStore);
  });

  describe("POST /api/auth/register", () => {
    it("registers a new user and returns a token", async () => {
      const res = await request(app)
        .post("/api/auth/register")
        .send({ email: "new@example.com", password: "password123" });

      expect(res.status).toBe(201);
      expect(res.body.token).toBeTruthy();
      expect(res.body.user.email).toBe("new@example.com");
      // The password hash must never be returned to the client.
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    it("rejects a duplicate email", async () => {
      await request(app)
        .post("/api/auth/register")
        .send({ email: "dup@example.com", password: "password123" });

      const res = await request(app)
        .post("/api/auth/register")
        .send({ email: "dup@example.com", password: "anotherpassword" });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/already exists/i);
    });

    it("rejects a password shorter than 8 characters", async () => {
      const res = await request(app)
        .post("/api/auth/register")
        .send({ email: "short@example.com", password: "short" });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/8 characters/i);
    });

    it("rejects an invalid email", async () => {
      const res = await request(app)
        .post("/api/auth/register")
        .send({ email: "not-an-email", password: "password123" });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/valid email/i);
    });
  });

  describe("POST /api/auth/login", () => {
    beforeEach(async () => {
      await request(app)
        .post("/api/auth/register")
        .send({ email: "user@example.com", password: "correctpassword" });
    });

    it("logs in with correct credentials", async () => {
      const res = await request(app)
        .post("/api/auth/login")
        .send({ email: "user@example.com", password: "correctpassword" });

      expect(res.status).toBe(200);
      expect(res.body.token).toBeTruthy();
      expect(res.body.user.email).toBe("user@example.com");
    });

    it("rejects a wrong password without revealing whether the email exists", async () => {
      const res = await request(app)
        .post("/api/auth/login")
        .send({ email: "user@example.com", password: "wrongpassword" });

      expect(res.status).toBe(401);
      expect(res.body.error).toBe("Invalid email or password");
    });

    it("rejects a login for an email that was never registered, with the same message", async () => {
      const res = await request(app)
        .post("/api/auth/login")
        .send({ email: "nobody@example.com", password: "whatever123" });

      expect(res.status).toBe(401);
      expect(res.body.error).toBe("Invalid email or password");
    });
  });

  describe("GET /api/auth/me", () => {
    it("rejects a request with no Authorization header", async () => {
      const res = await request(app).get("/api/auth/me");
      expect(res.status).toBe(401);
    });

    it("rejects a malformed/garbage token", async () => {
      const res = await request(app).get("/api/auth/me").set("Authorization", "Bearer garbage");
      expect(res.status).toBe(401);
    });

    it("returns the current user for a valid token", async () => {
      const registerRes = await request(app)
        .post("/api/auth/register")
        .send({ email: "me@example.com", password: "password123" });

      const res = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${registerRes.body.token}`);

      expect(res.status).toBe(200);
      expect(res.body.user.email).toBe("me@example.com");
    });
  });
});
