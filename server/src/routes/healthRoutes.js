import { Router } from "express";
import { z } from "zod";
import { checkHealth } from "../controllers/healthController.js";
import { validate } from "../middleware/validate.js";

const router = Router();

const healthQuerySchema = z.object({}).strict();

router.get("/", validate({ query: healthQuerySchema }), checkHealth);

export default router;
