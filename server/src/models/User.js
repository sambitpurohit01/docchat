// User model. Passwords are never stored in plaintext — only the bcrypt
// hash is persisted, and it's excluded from query results by default
// (select: false) so a stray `res.json(user)` can't leak it.

import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  passwordHash: {
    type: String,
    required: true,
    select: false,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// Never return passwordHash even if a query accidentally selects it in.
userSchema.set("toJSON", {
  transform: (doc, ret) => {
    delete ret.passwordHash;
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const User = mongoose.model("User", userSchema);
