// Rate limiters. Applied per-route (not globally) so limits can differ
// by how expensive/abusable each endpoint is.
//
// uploadLimiter and chatLimiter key by req.userId rather than IP —
// they're mounted after requireAuth (document.routes.js runs
// `router.use(requireAuth)` before any route-specific middleware), so
// req.userId is already set by the time these run. This gives true
// per-user limits rather than per-IP, which matters if many users
// share an IP (offices, NAT, campus networks) and shouldn't share a
// quota.
//
// authLimiter keys by IP (there's no logged-in user yet at
// register/login) — mainly to slow down credential-stuffing / brute
// force attempts against login.

import rateLimit from "express-rate-limit";

function byUserOrIp(req) {
  return req.userId ? `user:${req.userId}` : req.ip;
}

export const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: byUserOrIp,
  message: { error: "Too many uploads. Please wait a few minutes and try again." },
});

export const chatLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: byUserOrIp,
  message: { error: "Too many questions in a short time. Please slow down." },
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many attempts. Please wait a few minutes and try again." },
});
