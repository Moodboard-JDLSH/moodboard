import { Router } from "express";
import { z } from "zod";
import {
  createComment,
  createShareLink,
  deleteComment,
  getSharedBoard,
  getTeam,
  inviteMember,
  listComments,
  removeMember,
  updateMemberRole,
} from "../controllers/collabController.js";
import { optionalAuth, requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

const router = Router();

const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid identifier");
const roleSchema = z.enum(["editor", "viewer"]);

const boardParamsSchema = z
  .object({
    boardId: objectIdSchema,
  })
  .strict();

const memberParamsSchema = z
  .object({
    boardId: objectIdSchema,
    memberId: objectIdSchema,
  })
  .strict();

const commentParamsSchema = z
  .object({
    boardId: objectIdSchema,
    commentId: objectIdSchema,
  })
  .strict();

const shareParamsSchema = z
  .object({
    token: z.string().trim().min(20).max(1000),
  })
  .strict();

const inviteSchema = z
  .object({
    email: z.string().trim().email().max(160),
    role: roleSchema.default("editor"),
  })
  .strict();

const updateRoleSchema = z
  .object({
    role: roleSchema,
  })
  .strict();

const createCommentSchema = z
  .object({
    text: z.string().trim().min(1).max(1000),
    itemId: z.string().trim().min(1).max(100).nullable().optional(),
  })
  .strict();

router.get(
  "/boards/:boardId/team",
  requireAuth,
  validate({ params: boardParamsSchema }),
  getTeam,
);
router.post(
  "/boards/:boardId/invite",
  requireAuth,
  validate({ params: boardParamsSchema, body: inviteSchema }),
  inviteMember,
);
router.patch(
  "/boards/:boardId/members/:memberId",
  requireAuth,
  validate({ params: memberParamsSchema, body: updateRoleSchema }),
  updateMemberRole,
);
router.delete(
  "/boards/:boardId/members/:memberId",
  requireAuth,
  validate({ params: memberParamsSchema }),
  removeMember,
);

router.get(
  "/boards/:boardId/comments",
  optionalAuth,
  validate({ params: boardParamsSchema }),
  listComments,
);
router.post(
  "/boards/:boardId/comments",
  requireAuth,
  validate({ params: boardParamsSchema, body: createCommentSchema }),
  createComment,
);
router.delete(
  "/boards/:boardId/comments/:commentId",
  requireAuth,
  validate({ params: commentParamsSchema }),
  deleteComment,
);

router.post(
  "/boards/:boardId/share",
  requireAuth,
  validate({ params: boardParamsSchema }),
  createShareLink,
);
router.get("/share/:token", validate({ params: shareParamsSchema }), getSharedBoard);

export default router;
