import { Router } from "express";
import { uploadImage } from "../controllers/uploadController.js";
import { requireAuth } from "../middleware/auth.js";
import { uploadSingleImage } from "../middleware/upload.js";

const router = Router();

router.post("/", requireAuth, uploadSingleImage, uploadImage);

export default router;
