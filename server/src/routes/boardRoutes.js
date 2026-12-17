import { Router } from "express";
import { z } from "zod";
import {
  createBoard,
  deleteBoard,
  getBoard,
  listBoards,
  updateBoard,
} from "../controllers/boardController.js";
import { optionalAuth, requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

const router = Router();

const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid board id");

const boardParamsSchema = z
  .object({
    id: objectIdSchema,
  })
  .strict();

const categorySchema = z.enum(["uiux", "fashion", "styling", "interior", "vision"]);
const visibilitySchema = z.enum(["private", "public"]);
const backgroundColorSchema = z
  .string()
  .trim()
  .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Background colour must be a valid hex colour");

const itemCropSchema = z
  .object({
    x: z.number().finite().min(0).max(0.95),
    y: z.number().finite().min(0).max(0.95),
    width: z.number().finite().min(0.05).max(1),
    height: z.number().finite().min(0.05).max(1),
  })
  .strict();

const boardItemSchema = z
  .object({
    id: z.string().trim().min(1).max(100),
    type: z.enum(["image", "link", "note", "swatch", "text", "emoji"]),
    src: z.string().max(25000).optional().default(""),
    text: z.string().max(2000).optional().default(""),
    x: z.number().finite().min(-10000).max(10000),
    y: z.number().finite().min(-10000).max(10000),
    width: z.number().finite().min(20).max(4000),
    height: z.number().finite().min(20).max(4000),
    rotation: z.number().finite().min(-360).max(360),
    z: z.number().finite().min(0).max(10000),
    fontSize: z.number().finite().min(8).max(200).optional(),
    flipX: z.boolean().optional(),
    flipY: z.boolean().optional(),
    frame: z.enum(["none", "circle", "rounded", "heart", "star"]).optional(),
    crop: itemCropSchema.nullable().optional(),
  })
  .strict();

const createBoardSchema = z
  .object({
    title: z.string().trim().min(1).max(120),
    category: categorySchema,
    visibility: visibilitySchema.optional(),
    backgroundColor: backgroundColorSchema.optional(),
    tags: z.array(z.string().trim().max(40)).max(15).optional(),
    items: z.array(boardItemSchema).max(200).optional(),
  })
  .strict();

const updateBoardSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    category: categorySchema.optional(),
    visibility: visibilitySchema.optional(),
    backgroundColor: backgroundColorSchema.optional(),
    tags: z.array(z.string().trim().max(40)).max(15).optional(),
    items: z.array(boardItemSchema).max(200).optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.title !== undefined ||
      data.category !== undefined ||
      data.visibility !== undefined ||
      data.backgroundColor !== undefined ||
      data.tags !== undefined ||
      data.items !== undefined,
    "At least one field must be provided",
  );

router.get("/", requireAuth, listBoards);
router.post("/", requireAuth, validate({ body: createBoardSchema }), createBoard);
router.get("/:id", optionalAuth, validate({ params: boardParamsSchema }), getBoard);
router.patch(
  "/:id",
  requireAuth,
  validate({ params: boardParamsSchema, body: updateBoardSchema }),
  updateBoard,
);
router.delete("/:id", requireAuth, validate({ params: boardParamsSchema }), deleteBoard);

export default router;
