import fs from "node:fs/promises";
import path from "node:path";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { AppError } from "../middleware/errorHandler.js";
import { UPLOADS_DIR } from "../middleware/upload.js";
import { Board } from "../models/Board.js";
import { Upload } from "../models/Upload.js";
import { User } from "../models/User.js";
import { canEditBoard } from "./boardService.js";

const FILENAME_RE = /^[a-zA-Z0-9._-]+$/;
const SHARE_TOKEN_PURPOSE = "board-share";

export function resolveUploadFilePath(filename) {
  if (
    typeof filename !== "string" ||
    !FILENAME_RE.test(filename) ||
    filename.includes("..")
  ) {
    return null;
  }
  const uploadsRoot = path.resolve(UPLOADS_DIR);
  const resolved = path.resolve(uploadsRoot, filename);
  if (!resolved.startsWith(`${uploadsRoot}${path.sep}`)) {
    return null;
  }
  return resolved;
}

function verifyShareToken(shareToken) {
  if (!shareToken || typeof shareToken !== "string") {
    return null;
  }
  try {
    const payload = jwt.verify(shareToken, env.JWT_SECRET);
    if (payload?.purpose !== SHARE_TOKEN_PURPOSE || !payload?.boardId) {
      return null;
    }
    return String(payload.boardId);
  } catch {
    return null;
  }
}

export async function authorizeUploadAccess(
  filename,
  { userId = null, shareToken = "" } = {},
) {
  const filePath = resolveUploadFilePath(filename);
  if (!filePath) {
    throw new AppError(400, "Invalid upload filename");
  }

  try {
    const stat = await fs.stat(filePath);
    if (!stat.isFile()) {
      throw new AppError(404, "Image not found");
    }
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    throw new AppError(404, "Image not found");
  }

  const imageUrl = `/uploads/${filename}`;

  const isAvatar = await User.exists({ avatarUrl: imageUrl });
  if (isAvatar) {
    return { allowed: true, isPublic: true, filePath };
  }

  const onPublicBoard = await Board.exists({
    visibility: "public",
    "items.src": imageUrl,
  });
  if (onPublicBoard) {
    return { allowed: true, isPublic: true, filePath };
  }

  const sharedBoardId = verifyShareToken(shareToken);
  if (sharedBoardId) {
    const onSharedBoard = await Board.exists({
      _id: sharedBoardId,
      "items.src": imageUrl,
    });
    if (onSharedBoard) {
      return { allowed: true, isPublic: false, filePath };
    }
  }

  if (userId) {
    const onMemberBoard = await Board.exists({
      "items.src": imageUrl,
      $or: [{ ownerId: userId }, { "members.userId": userId }],
    });
    if (onMemberBoard) {
      return { allowed: true, isPublic: false, filePath };
    }

    const uploadRecord = await Upload.findOne({ filename }).lean();
    if (uploadRecord) {
      if (String(uploadRecord.uploaderId) === String(userId)) {
        return { allowed: true, isPublic: false, filePath };
      }
      if (uploadRecord.boardId) {
        const targetBoard = await Board.findById(uploadRecord.boardId)
          .select("ownerId members visibility")
          .lean();
        if (targetBoard && canEditBoard(targetBoard, userId)) {
          return {
            allowed: true,
            isPublic: false,
            filePath,
          };
        }
      }
    }
  }

  throw new AppError(
    userId ? 403 : 401,
    userId
      ? "You do not have permission to view this image"
      : "Authentication required",
  );
}
