import { AppError } from "../middleware/errorHandler.js";
import { saveValidatedImage } from "../middleware/upload.js";
import { Board } from "../models/Board.js";
import { canEditBoard } from "../services/boardService.js";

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
  res.status(201).json(saved);
}
