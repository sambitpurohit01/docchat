// Central error-handling middleware. Must be registered LAST in app.js
// (after all routes) — Express recognizes it as an error handler because
// it takes 4 arguments.
//
// Any `throw new AppError(...)` or any error passed to next(err) anywhere
// in the app ends up here. In production we hide stack traces and
// internal error messages from the client.

import { env } from "../config/env.js";

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || 500;
  const isOperational = err.isOperational === true;

  // Log full detail server-side always.
  // eslint-disable-next-line no-console
  console.error(`[error] ${req.method} ${req.originalUrl} ->`, err);

  const message =
    isOperational || env.nodeEnv !== "production"
      ? err.message
      : "Something went wrong. Please try again.";

  const body = { error: message };

  if (env.nodeEnv !== "production" && err.stack) {
    body.stack = err.stack;
  }

  res.status(statusCode).json(body);
}

// 404 handler for routes that don't match anything. Registered right
// before errorHandler in app.js.
export function notFoundHandler(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}
