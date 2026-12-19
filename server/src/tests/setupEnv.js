// Runs before any test file's imports are evaluated (Jest's
// `setupFiles`), so config/env.js's startup validation always finds
// these set. Test-only values — never real secrets.
process.env.MONGODB_URI = "mongodb://localhost:27017/docchat-test";
process.env.JWT_SECRET = "test-jwt-secret-do-not-use-in-production";
