import { AppError } from "../middleware/errorHandler.js";
import { saveValidatedImage } from "../middleware/upload.js";
import { Board } from "../models/Board.js";
import { Upload } from "../models/Upload.js";
import { canEditBoard } from "../services/boardService.js";
import { authorizeUploadAccess } from "../services/uploadService.js";

const OBJECT_ID_RE = /^[0-9a-fA-F]{24}$/;

export async function uploadImage(req, res) {
  if (!req.file) {
    throw new AppError(400, "An image file is required");
  }

  const boardId =
    typeof req.body?.boardId === "string"
      ? req.body.boardId
      : typeof req.query?.boardId === "string"
        ? req.query.boardId
        : "";

  if (boardId) {
    if (!OBJECT_ID_RE.test(boardId)) {
      throw new AppError(400, "Invalid board id");
    }
    const board = await Board.findById(boardId);
    if (!board) {
      throw new AppError(404, "Board not found");
    }
    if (!canEditBoard(board, req.user._id)) {
      throw new AppError(403, "You do not have permission to upload to this board");
    }
  }

  const saved = await saveValidatedImage(req.file.buffer);
  await Upload.create({
    filename: saved.filename,
    uploaderId: req.user._id,
    boardId: boardId || null,
  });

  res.status(201).json({
    url: saved.url,
    mimeType: saved.mimeType,
    size: saved.size,
  });
}

export async function serveUploadedImage(req, res) {
  const shareToken = typeof req.query?.share === "string" ? req.query.share : "";
  const access = await authorizeUploadAccess(req.params.filename, {
    userId: req.user?._id || null,
    shareToken,
  });

  res.setHeader("Cache-Control", "private, no-store, max-age=0");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  res.setHeader("Vary", "Cookie");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.sendFile(access.filePath, {
    cacheControl: false,
    etag: false,
    lastModified: false,
  });
}
