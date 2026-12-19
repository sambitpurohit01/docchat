// Configures multer for in-memory file uploads (files are processed in
// RAM and never written to disk — see the security checklist in the
// build brief), restricted to PDF/DOCX and a 10 MB size cap.
//
// Exported as `uploadSingleDocument` rather than the raw multer
// middleware so multer's errors (wrong file type, too large) get
// converted into our standard AppError shape instead of Express's
// default plain-text error page.

import multer from "multer";
import { AppError } from "../utils/AppError.js";
import { PDF_MIME_TYPE, DOCX_MIME_TYPE } from "../services/extractText.js";

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_MIME_TYPES = new Set([PDF_MIME_TYPE, DOCX_MIME_TYPE]);

const multerUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(new AppError("Only PDF and DOCX files are supported", 400));
    }
    cb(null, true);
  },
});

export function uploadSingleDocument(req, res, next) {
  multerUpload.single("file")(req, res, (err) => {
    if (!err) return next();

    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return next(new AppError("File too large. Max size is 10 MB.", 413));
      }
      return next(new AppError(err.message, 400));
    }

    // AppError thrown from fileFilter, or any other unexpected error.
    next(err);
  });
}
