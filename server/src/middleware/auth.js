// Verifies the `Authorization: Bearer <token>` header, and if valid,
// attaches `req.userId` for downstream route handlers to use.
// Every protected route (auth/me, all /documents routes) uses this.

import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");

  if (scheme !== "Bearer" || !token) {
    return next(new AppError("Missing or malformed Authorization header", 401));
  }

  try {
    const payload = jwt.verify(token, env.jwtSecret);
    req.userId = payload.sub;
    next();
  } catch (err) {
    next(new AppError("Invalid or expired token", 401));
  }
}
