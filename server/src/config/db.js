// Connects to MongoDB Atlas via Mongoose. Kept separate from server.js
// so tests or scripts can import just the connection logic.

import mongoose from "mongoose";
import { env } from "./env.js";

export async function connectDB() {
  mongoose.set("strictQuery", true);

  try {
    await mongoose.connect(env.mongodbUri);
    // eslint-disable-next-line no-console
    console.log(`[db] Connected to MongoDB (${mongoose.connection.name})`);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error("[db] Failed to connect to MongoDB:", err.message);
    process.exit(1);
  }
}
