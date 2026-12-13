import { Router } from "express";
import { z } from "zod";
import {
  login,
  logout,
  me,
  register,
  updateMe,
} from "../controllers/authController.js";
import { requireAuth } from "../middleware/auth.js";
import { loginRateLimiter, registerRateLimiter } from "../middleware/security.js";
import { validate } from "../middleware/validate.js";

const router = Router();

const avatarUrlSchema = z
  .string()
  .trim()
  .max(2000)
  .refine((value) => {
    if (!value) {
      return true;
    }
    try {
      const parsed = new URL(value);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }, "Avatar URL must be a valid http or https URL");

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
    avatarUrl: avatarUrlSchema.optional(),
  })
  .strict()
  .refine(
    (data) => data.name !== undefined || data.avatarUrl !== undefined,
    "At least one field must be provided",
  );

router.post(
  "/register",
  registerRateLimiter,
  validate({ body: registerSchema }),
  register,
);
router.post("/login", loginRateLimiter, validate({ body: loginSchema }), login);
router.post("/logout", logout);
router.get("/me", requireAuth, me);
router.patch("/me", requireAuth, validate({ body: updateMeSchema }), updateMe);

export default router;
