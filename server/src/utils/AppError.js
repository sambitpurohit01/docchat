// A small custom error class so controllers can throw an error with an
// HTTP status code attached, e.g. `throw new AppError("Not found", 404)`.
// The central error handler (middleware/errorHandler.js) knows how to
// read `.statusCode` off errors created with this class.

export class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true; // distinguishes "expected" errors from bugs
    Error.captureStackTrace(this, this.constructor);
  }
}
