// Auth business logic: register, login, me.
// Validation schemas live here (rather than a separate file) since
// they're small and only ever used by auth.routes.js.

import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { z } from "zod";

import { User } from "../models/User.js";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const BCRYPT_COST = 10;
const TOKEN_EXPIRY = "7d";

export const registerSchema = z.object({
  email: z.string().trim().email("Must be a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Must be a valid email address"),
  password: z.string().min(1, "Password is required"),
});

function signToken(userId) {
  return jwt.sign({ sub: userId }, env.jwtSecret, { expiresIn: TOKEN_EXPIRY });
}

export const register = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new AppError("An account with this email already exists", 400);
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  const user = await User.create({ email, passwordHash });

  const token = signToken(user.id);
  res.status(201).json({ token, user });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // +passwordHash overrides the model's `select: false` for this one query.
  const user = await User.findOne({ email: email.toLowerCase() }).select("+passwordHash");
  if (!user) {
    throw new AppError("Invalid email or password", 401);
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) {
    throw new AppError("Invalid email or password", 401);
  }

  const token = signToken(user.id);
  res.status(200).json({ token, user });
});

export const me = asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) {
    throw new AppError("User not found", 404);
  }
  res.status(200).json({ user });
});
