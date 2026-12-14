import { Router } from "express";
import { z } from "zod";
import {
  generateBoard,
  getBoardForTheme,
  getStatus,
  listBoards,
  proxyBoardImage,
} from "../controllers/smartController.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

const router = Router();

const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid identifier");

const boardParamsSchema = z
  .object({
    id: objectIdSchema,
  })
  .strict();

const proxyQuerySchema = z
  .object({
    itemId: z.string().trim().min(1).max(100),
  })
  .strict();

const generateBoardSchema = z
  .object({
    prompt: z.string().trim().min(3).max(500),
    category: z.enum(["uiux", "fashion", "styling", "interior", "vision"]),
    visibility: z.enum(["private", "public"]).optional().default("private"),
  })
  .strict();

router.get("/status", requireAuth, getStatus);
router.get("/boards", requireAuth, listBoards);
router.get(
  "/boards/:id",
  requireAuth,
  validate({ params: boardParamsSchema }),
  getBoardForTheme,
);
router.get(
  "/boards/:id/image-proxy",
  requireAuth,
  validate({ params: boardParamsSchema, query: proxyQuerySchema }),
  proxyBoardImage,
);
router.post(
  "/generate",
  requireAuth,
  validate({ body: generateBoardSchema }),
  generateBoard,
);

export default router;
