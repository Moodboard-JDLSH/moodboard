import cookieParser from "cookie-parser";
import express from "express";
import { serveUploadedImage } from "./controllers/uploadController.js";
import { optionalAuth } from "./middleware/auth.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import {
  apiRateLimiter,
  buildCorsMiddleware,
  buildHelmetMiddleware,
} from "./middleware/security.js";
import apiRoutes from "./routes/index.js";

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);
  app.use(buildHelmetMiddleware());
  app.use(buildCorsMiddleware());
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.get("/uploads/:filename", optionalAuth, serveUploadedImage);
  app.use("/api", apiRateLimiter, apiRoutes);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
