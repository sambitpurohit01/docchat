import { Router } from "express";

import { requireAuth } from "../middleware/auth.js";
import { uploadSingleDocument } from "../middleware/upload.js";
import { validate } from "../middleware/validate.js";
import { uploadLimiter, chatLimiter } from "../middleware/rateLimit.js";
import {
  uploadDocument,
  listDocuments,
  getDocument,
  getDocumentText,
  deleteDocument,
} from "../controllers/document.controller.js";
import { postChat, getMessages, chatSchema } from "../controllers/chat.controller.js";

const router = Router();

// Every document route requires a logged-in user.
router.use(requireAuth);

router.post("/", uploadLimiter, uploadSingleDocument, uploadDocument);
router.get("/", listDocuments);
router.get("/:id", getDocument);
router.get("/:id/text", getDocumentText);
router.delete("/:id", deleteDocument);
router.post("/:id/chat", chatLimiter, validate(chatSchema), postChat);
router.get("/:id/messages", getMessages);

export default router;
