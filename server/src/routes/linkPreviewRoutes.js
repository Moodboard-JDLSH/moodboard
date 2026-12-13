import { Router } from "express";
import { z } from "zod";
import { previewLink } from "../controllers/linkPreviewController.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

const router = Router();

const linkPreviewSchema = z
  .object({
    url: z.string().trim().min(1).max(2000),
  })
  .strict();

router.post("/", requireAuth, validate({ body: linkPreviewSchema }), previewLink);

export default router;
