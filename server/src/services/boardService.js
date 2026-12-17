import { Board } from "../models/Board.js";
import { AppError } from "../middleware/errorHandler.js";
import { sanitizeText } from "./sanitizeService.js";

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const DATA_IMAGE_RE =
  /^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml)(;[a-zA-Z0-9=+.-]+)*,[\s\S]+$/i;
const ALLOWED_IMAGE_FRAMES = new Set([
  "none",
  "circle",
  "rounded",
  "heart",
  "star",
]);

export function getBoardRole(board, userId) {
  if (!userId) {
    return null;
  }
  const uid = String(userId);
  if (String(board.ownerId) === uid) {
    return "owner";
  }
  const member = (board.members || []).find((entry) => String(entry.userId) === uid);
  return member?.role || null;
}

export function canReadBoard(board, userId) {
  return board.visibility === "public" || Boolean(getBoardRole(board, userId));
}

export function canEditBoard(board, userId) {
  const role = getBoardRole(board, userId);
  return role === "owner" || role === "editor";
}

function serializeBoard(board, userId) {
  const json = typeof board.toJSON === "function" ? board.toJSON() : { ...board };
  return {
    ...json,
    backgroundColor: json.backgroundColor || "#f7f3ec",
    myRole: getBoardRole(board, userId),
  };
}

function sanitizeItemSrc(type, rawSrc) {
  const src = typeof rawSrc === "string" ? rawSrc.trim() : "";
  if (!src) {
    return "";
  }

  if (type === "swatch" || type === "note") {
    return HEX_COLOR_RE.test(src) ? src.toLowerCase() : "";
  }

  if (type === "text" || type === "emoji") {
    return "";
  }

  if (type === "image") {
    if (src.startsWith("/uploads/") && !src.includes("..")) {
      return src;
    }
    if (DATA_IMAGE_RE.test(src)) {
      return src;
    }
    try {
      const parsed = new URL(src);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.toString();
      }
    } catch {
      return "";
    }
    return "";
  }

  if (type === "link") {
    try {
      const parsed = new URL(src);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.toString();
      }
    } catch {
      return "";
    }
    return "";
  }

  return "";
}

function sanitizeCrop(rawCrop) {
  if (!rawCrop || typeof rawCrop !== "object") {
    return null;
  }
  const rawX = Number(rawCrop.x);
  const rawY = Number(rawCrop.y);
  const rawWidth = Number(rawCrop.width);
  const rawHeight = Number(rawCrop.height);
  if (
    !Number.isFinite(rawX) ||
    !Number.isFinite(rawY) ||
    !Number.isFinite(rawWidth) ||
    !Number.isFinite(rawHeight)
  ) {
    return null;
  }
  const x = Math.max(0, Math.min(0.95, rawX));
  const y = Math.max(0, Math.min(0.95, rawY));
  const width = Math.max(0.05, Math.min(1 - x, rawWidth));
  const height = Math.max(0.05, Math.min(1 - y, rawHeight));
  return {
    x: Math.round(x * 10000) / 10000,
    y: Math.round(y * 10000) / 10000,
    width: Math.round(width * 10000) / 10000,
    height: Math.round(height * 10000) / 10000,
  };
}

function sanitizeItems(items) {
  if (!Array.isArray(items)) {
    return [];
  }
  return items.map((item, index) => ({
    id: sanitizeText(item.id) || `item-${Date.now()}-${index}`,
    type: item.type,
    src: sanitizeItemSrc(item.type, item.src),
    text: sanitizeText(item.text || "").slice(0, 2000),
    x: Number.isFinite(item.x) ? item.x : 0,
    y: Number.isFinite(item.y) ? item.y : 0,
    width: Number.isFinite(item.width) ? Math.max(20, Math.min(4000, item.width)) : 220,
    height: Number.isFinite(item.height) ? Math.max(20, Math.min(4000, item.height)) : 160,
    rotation: Number.isFinite(item.rotation) ? item.rotation : 0,
    z: Number.isFinite(item.z) ? item.z : index + 1,
    ...(Number.isFinite(item.fontSize)
      ? { fontSize: Math.max(8, Math.min(200, Math.round(item.fontSize))) }
      : {}),
    ...(item.type === "image"
      ? {
          flipX: Boolean(item.flipX),
          flipY: Boolean(item.flipY),
          frame: ALLOWED_IMAGE_FRAMES.has(item.frame) ? item.frame : "none",
          crop: sanitizeCrop(item.crop),
        }
      : {}),
  }));
}

function sanitizeBackgroundColor(rawColor) {
  const trimmed = typeof rawColor === "string" ? rawColor.trim() : "";
  if (!HEX_COLOR_RE.test(trimmed)) {
    throw new AppError(400, "Background colour must be a valid hex colour");
  }
  return trimmed.toLowerCase();
}

function sanitizeTags(tags) {
  if (!Array.isArray(tags)) {
    return [];
  }
  const unique = new Set();
  for (const tag of tags) {
    const cleaned = sanitizeText(tag).toLowerCase().slice(0, 40);
    if (cleaned) {
      unique.add(cleaned);
    }
    if (unique.size >= 15) {
      break;
    }
  }
  return Array.from(unique);
}

export async function listUserBoards(userId) {
  const boards = await Board.find({
    $or: [{ ownerId: userId }, { "members.userId": userId }],
  }).sort({ updatedAt: -1 });

  return boards.map((board) => serializeBoard(board, userId));
}

export async function getBoardById(boardId, userId) {
  const board = await Board.findById(boardId);
  if (!board) {
    throw new AppError(404, "Board not found");
  }

  if (!canReadBoard(board, userId)) {
    if (!userId) {
      throw new AppError(401, "Authentication required");
    }
    throw new AppError(403, "You do not have access to this board");
  }

  return serializeBoard(board, userId);
}

export async function createBoardForUser(userId, payload) {
  const title = sanitizeText(payload.title).slice(0, 120);
  if (!title) {
    throw new AppError(400, "Board title is required");
  }

  const board = await Board.create({
    title,
    category: payload.category,
    ownerId: userId,
    visibility: payload.visibility || "private",
    backgroundColor:
      payload.backgroundColor !== undefined
        ? sanitizeBackgroundColor(payload.backgroundColor)
        : "#f7f3ec",
    members: [{ userId, role: "owner" }],
    tags: sanitizeTags(payload.tags),
    items: sanitizeItems(payload.items),
  });

  return serializeBoard(board, userId);
}

export async function updateBoardForUser(boardId, userId, payload) {
  const board = await Board.findById(boardId);
  if (!board) {
    throw new AppError(404, "Board not found");
  }

  if (!canEditBoard(board, userId)) {
    throw new AppError(403, "You do not have permission to edit this board");
  }

  const role = getBoardRole(board, userId);

  if (payload.visibility !== undefined && payload.visibility !== board.visibility) {
    if (role !== "owner") {
      throw new AppError(403, "Only the board owner can change visibility");
    }
    board.visibility = payload.visibility;
  }

  if (payload.title !== undefined) {
    const title = sanitizeText(payload.title).slice(0, 120);
    if (!title) {
      throw new AppError(400, "Board title cannot be empty");
    }
    board.title = title;
  }

  if (payload.category !== undefined) {
    board.category = payload.category;
  }

  if (payload.backgroundColor !== undefined) {
    board.backgroundColor = sanitizeBackgroundColor(payload.backgroundColor);
  }

  if (payload.tags !== undefined) {
    board.tags = sanitizeTags(payload.tags);
  }

  if (payload.items !== undefined) {
    board.items = sanitizeItems(payload.items);
  }

  await board.save();
  return serializeBoard(board, userId);
}

export async function deleteBoardForUser(boardId, userId) {
  const board = await Board.findById(boardId);
  if (!board) {
    throw new AppError(404, "Board not found");
  }

  if (getBoardRole(board, userId) !== "owner") {
    throw new AppError(403, "Only the board owner can delete this board");
  }

  await board.deleteOne();
  return { ok: true, id: boardId };
}
