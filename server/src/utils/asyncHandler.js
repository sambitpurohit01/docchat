// Wraps an async Express route handler so that any rejected promise
// (thrown error) is forwarded to next(err) automatically, instead of
// needing a try/catch in every single controller function.
//
// Usage:
//   router.get("/foo", asyncHandler(async (req, res) => { ... }));

export function asyncHandler(fn) {
  return function wrapped(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
