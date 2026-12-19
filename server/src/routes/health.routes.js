// Simple health check route. The client dashboard/skeleton pings this
// on load so we can visually confirm client <-> server <-> DB wiring
// works before building any real features.

import { Router } from "express";
import mongoose from "mongoose";

const router = Router();

router.get("/health", (req, res) => {
  const dbStates = ["disconnected", "connected", "connecting", "disconnecting"];

  res.json({
    status: "ok",
    uptimeSeconds: Math.round(process.uptime()),
    db: dbStates[mongoose.connection.readyState] || "unknown",
    timestamp: new Date().toISOString(),
  });
});

export default router;
