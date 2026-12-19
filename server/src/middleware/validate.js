// Wraps a zod schema as Express middleware: validates req.body against
// the schema, replaces req.body with the parsed (and type-coerced)
// result, or forwards a 400 AppError with a readable message.
//
// Usage:
//   router.post("/register", validate(registerSchema), authController.register);

import { AppError } from "../utils/AppError.js";

export function validate(schema) {
  return function validateMiddleware(req, res, next) {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      const message = result.error.issues
        .map((issue) => `${issue.path.join(".") || "body"}: ${issue.message}`)
        .join("; ");
      return next(new AppError(message, 400));
    }

    req.body = result.data;
    next();
  };
}
