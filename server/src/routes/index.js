import { Router } from "express";
import authRoutes from "./authRoutes.js";
import boardRoutes from "./boardRoutes.js";
import collabRoutes from "./collabRoutes.js";
import exploreRoutes from "./exploreRoutes.js";
import healthRoutes from "./healthRoutes.js";
import linkPreviewRoutes from "./linkPreviewRoutes.js";
import smartRoutes from "./smartRoutes.js";
import uploadRoutes from "./uploadRoutes.js";

const router = Router();

router.use("/health", healthRoutes);
router.use("/auth", authRoutes);
router.use("/boards", boardRoutes);
router.use("/collab", collabRoutes);
router.use("/explore", exploreRoutes);
router.use("/uploads", uploadRoutes);
router.use("/link-preview", linkPreviewRoutes);
router.use("/smart", smartRoutes);

export default router;
