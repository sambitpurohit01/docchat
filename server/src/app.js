// Configures the Express app: global middleware + route mounting.
// Kept separate from server.js so tests can import `app` directly
// with Supertest, without actually binding a port or connecting to DB.

import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";

import { env } from "./config/env.js";
import healthRoutes from "./routes/health.routes.js";
import authRoutes from "./routes/auth.routes.js";
import documentRoutes from "./routes/document.routes.js";
import { notFoundHandler, errorHandler } from "./middleware/errorHandler.js";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.clientOrigin,
      credentials: true,
    })
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(morgan(env.nodeEnv === "development" ? "dev" : "combined"));

  // All routes live under /api.
  // health.routes.js defines GET /health -> served as /api/health.
  // auth.routes.js defines /register, /login, /me -> served as /api/auth/*.
  // document.routes.js defines upload/list/get/text -> served as /api/documents/*.
  app.use("/api", healthRoutes);
  app.use("/api/auth", authRoutes);
  app.use("/api/documents", documentRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
