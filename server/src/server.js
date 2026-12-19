// Entry point: connects to the database, then starts listening.
// Run with `npm run dev` (auto-restarts on file changes) or `npm start`.

import { env } from "./config/env.js";
import { connectDB } from "./config/db.js";
import { createApp } from "./app.js";

// A safety net, not a substitute for handling errors properly where
// they occur — asyncHandler + the central error handler already catch
// everything inside a request. This catches anything outside that
// (a background promise nobody awaited, a genuine bug) so the process
// logs clearly and exits, rather than continuing in a possibly-corrupt
// state or crashing silently.
process.on("unhandledRejection", (reason) => {
  // eslint-disable-next-line no-console
  console.error("[server] Unhandled promise rejection:", reason);
  process.exit(1);
});

process.on("uncaughtException", (err) => {
  // eslint-disable-next-line no-console
  console.error("[server] Uncaught exception:", err);
  process.exit(1);
});

async function main() {
  await connectDB();

  const app = createApp();

  app.listen(env.port, () => {
    // eslint-disable-next-line no-console
    console.log(`[server] DocChat API listening on http://localhost:${env.port}`);
    // eslint-disable-next-line no-console
    console.log(`[server] Health check: http://localhost:${env.port}/api/health`);
  });
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error("[server] Fatal startup error:", err);
  process.exit(1);
});
