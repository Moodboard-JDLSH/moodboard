import { Router } from "express";
import { z } from "zod";
import {
  getExploreBoard,
  listExploreBoards,
  remixBoard,
  toggleFollow,
  toggleLike,
  toggleSave,
} from "../controllers/exploreController.js";
import { optionalAuth, requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

const router = Router();

const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid identifier");

const boardParamsSchema = z
  .object({
    id: objectIdSchema,
  })
  .strict();

const userParamsSchema = z
  .object({
    userId: objectIdSchema,
  })
  .strict();

const listQuerySchema = z
  .object({
    q: z.string().trim().max(80).optional().default(""),
    category: z
      .enum(["", "uiux", "fashion", "styling", "interior", "vision"])
      .optional()
      .default(""),
    tag: z.string().trim().max(40).optional().default(""),
    scope: z.enum(["all", "saved", "following"]).optional().default("all"),
    sort: z.enum(["recent", "popular"]).optional().default("recent"),
  })
  .strict();

const remixBodySchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    visibility: z.enum(["private", "public"]).optional(),
  })
  .strict()
  .optional()
  .default({});

router.get(
  "/",
  optionalAuth,
  validate({ query: listQuerySchema }),
  listExploreBoards,
);
router.get(
  "/boards/:id",
  optionalAuth,
  validate({ params: boardParamsSchema }),
  getExploreBoard,
);
router.post(
  "/boards/:id/like",
  requireAuth,
  validate({ params: boardParamsSchema }),
  toggleLike,
);
router.post(
  "/boards/:id/save",
  requireAuth,
  validate({ params: boardParamsSchema }),
  toggleSave,
);
router.post(
  "/boards/:id/remix",
  requireAuth,
  validate({ params: boardParamsSchema, body: remixBodySchema }),
  remixBoard,
);
router.post(
  "/users/:userId/follow",
  requireAuth,
  validate({ params: userParamsSchema }),
  toggleFollow,
);

export default router;
