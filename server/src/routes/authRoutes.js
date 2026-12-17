import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import {
  deleteMe,
  login,
  logout,
  me,
  register,
  updateMe,
} from "../controllers/authController.js";
import { requireAuth } from "../middleware/auth.js";
import { AppError } from "../middleware/errorHandler.js";
import { loginRateLimiter, registerRateLimiter } from "../middleware/security.js";
import { validate } from "../middleware/validate.js";
import { MAX_AVATAR_BYTES } from "../services/authService.js";

const router = Router();

const ALLOWED_AVATAR_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

const avatarMulter = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_AVATAR_BYTES,
    files: 1,
  },
  fileFilter(_req, file, callback) {
    if (!ALLOWED_AVATAR_MIME_TYPES.has(file.mimetype)) {
      return callback(
        new AppError(400, "Profile picture must be a PNG, JPG, or WebP image"),
      );
    }
    return callback(null, true);
  },
});

function uploadAvatarOptional(req, res, next) {
  if (!req.is("multipart/form-data")) {
    return next();
  }
  return avatarMulter.single("avatar")(req, res, (err) => {
    if (!err) {
      return next();
    }
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return next(new AppError(400, "Profile picture must be 2 MB or smaller"));
      }
      return next(new AppError(400, err.message || "Invalid profile picture upload"));
    }
    return next(err);
  });
}

const registerSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email().max(160),
    password: z.string().min(8).max(128),
  })
  .strict();

const loginSchema = z
  .object({
    email: z.string().trim().email().max(160),
    password: z.string().min(1).max(128),
  })
  .strict();

const updateMeSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    removeAvatar: z
      .union([
        z.boolean(),
        z.enum(["true", "false"]).transform((value) => value === "true"),
      ])
      .optional(),
  })
  .strict();

const deleteMeSchema = z
  .object({
    password: z.string().min(1).max(128),
    confirmation: z
      .string()
      .trim()
      .refine((value) => value === "DELETE", "Type DELETE to confirm account deletion"),
  })
  .strict();

router.post(
  "/register",
  registerRateLimiter,
  validate({ body: registerSchema }),
  register,
);
router.post("/login", loginRateLimiter, validate({ body: loginSchema }), login);
router.post("/logout", logout);
router.get("/me", requireAuth, me);
router.patch(
  "/me",
  requireAuth,
  uploadAvatarOptional,
  validate({ body: updateMeSchema }),
  updateMe,
);
router.delete("/me", requireAuth, validate({ body: deleteMeSchema }), deleteMe);

export default router;
