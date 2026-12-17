import crypto from "node:crypto";
import { z } from "zod";
import { Server } from "socket.io";
import { env } from "../config/env.js";
import { Board } from "../models/Board.js";
import { User } from "../models/User.js";
import { AUTH_COOKIE_NAME, verifyAuthToken } from "../services/authService.js";
import { canReadBoard, getBoardRole, updateBoardForUser } from "../services/boardService.js";

const CURSOR_PALETTE = [
  "#ff6b57",
  "#171412",
  "#3b5bdb",
  "#2b8a3e",
  "#ae3ec9",
  "#c92a2a",
];

const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/);

const joinSchema = z
  .object({
    boardId: objectIdSchema,
  })
  .strict();

const cursorSchema = z
  .object({
    boardId: objectIdSchema,
    x: z.number().finite().min(-20000).max(20000),
    y: z.number().finite().min(-20000).max(20000),
  })
  .strict();

const itemCropSchema = z
  .object({
    x: z.number().finite().min(0).max(0.95),
    y: z.number().finite().min(0).max(0.95),
    width: z.number().finite().min(0.05).max(1),
    height: z.number().finite().min(0.05).max(1),
  })
  .strict();

const boardItemSchema = z
  .object({
    id: z.string().trim().min(1).max(100),
    type: z.enum(["image", "link", "note", "swatch", "text", "emoji"]),
    src: z.string().max(25000).optional().default(""),
    text: z.string().max(2000).optional().default(""),
    x: z.number().finite().min(-10000).max(10000),
    y: z.number().finite().min(-10000).max(10000),
    width: z.number().finite().min(20).max(4000),
    height: z.number().finite().min(20).max(4000),
    rotation: z.number().finite().min(-360).max(360),
    z: z.number().finite().min(0).max(10000),
    fontSize: z.number().finite().min(8).max(200).optional(),
    flipX: z.boolean().optional(),
    flipY: z.boolean().optional(),
    frame: z.enum(["none", "circle", "rounded", "heart", "star"]).optional(),
    crop: itemCropSchema.nullable().optional(),
  })
  .strict();

const itemsSyncSchema = z
  .object({
    boardId: objectIdSchema,
    items: z.array(boardItemSchema).max(200),
  })
  .strict();

let ioInstance = null;
const boardPresence = new Map();

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== "string") {
    return cookies;
  }
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) {
      continue;
    }
    const key = part.slice(0, idx).trim();
    const rawValue = part.slice(idx + 1).trim();
    if (!key) {
      continue;
    }
    try {
      cookies[key] = decodeURIComponent(rawValue);
    } catch {
      cookies[key] = rawValue;
    }
  }
  return cookies;
}

function getColorForUser(userId) {
  const hash = crypto.createHash("sha256").update(String(userId)).digest();
  return CURSOR_PALETTE[hash[0] % CURSOR_PALETTE.length];
}

function listPresenceForBoard(boardId) {
  const roomMap = boardPresence.get(boardId);
  if (!roomMap) {
    return [];
  }
  const byUser = new Map();
  for (const entry of roomMap.values()) {
    byUser.set(entry.userId, {
      userId: entry.userId,
      name: entry.name,
      avatarUrl: entry.avatarUrl,
      role: entry.role,
      color: entry.color,
    });
  }
  return Array.from(byUser.values());
}

function broadcastPresence(boardId) {
  if (!ioInstance) {
    return;
  }
  ioInstance.to(`board:${boardId}`).emit("board:presence", {
    boardId,
    users: listPresenceForBoard(boardId),
  });
}

function removeSocketFromBoard(socket, boardId) {
  const roomMap = boardPresence.get(boardId);
  if (roomMap) {
    roomMap.delete(socket.id);
    if (roomMap.size === 0) {
      boardPresence.delete(boardId);
    }
  }
  socket.leave(`board:${boardId}`);
  broadcastPresence(boardId);
}

export function emitToBoardRoom(boardId, event, payload) {
  if (!ioInstance || !boardId) {
    return;
  }
  ioInstance.to(`board:${String(boardId)}`).emit(event, payload);
}

export function initCollabSocket(httpServer) {
  const allowedOrigins = env.CLIENT_ORIGIN.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  const io = new Server(httpServer, {
    cors: {
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error("CORS origin denied"));
      },
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers?.cookie);
      const token = cookies[AUTH_COOKIE_NAME];
      if (!token) {
        return next(new Error("Authentication required"));
      }
      const payload = verifyAuthToken(token);
      if (!payload?.sub) {
        return next(new Error("Authentication required"));
      }
      const user = await User.findById(payload.sub);
      if (!user) {
        return next(new Error("Authentication required"));
      }
      socket.data.user = {
        _id: String(user._id),
        name: user.name,
        avatarUrl: user.avatarUrl || "",
        color: getColorForUser(user._id),
      };
      socket.data.boardIds = new Set();
      return next();
    } catch {
      return next(new Error("Authentication required"));
    }
  });

  io.on("connection", (socket) => {
    const user = socket.data.user;

    socket.on("board:join", async (rawPayload, ack) => {
      const parsed = joinSchema.safeParse(rawPayload);
      if (!parsed.success) {
        if (typeof ack === "function") {
          ack({ ok: false, error: "Invalid board id" });
        }
        return;
      }

      const { boardId } = parsed.data;

      try {
        const board = await Board.findById(boardId)
          .select("ownerId members visibility")
          .lean();
        if (!board || !canReadBoard(board, user._id)) {
          if (typeof ack === "function") {
            ack({ ok: false, error: "You do not have access to this board" });
          }
          return;
        }

        const role = getBoardRole(board, user._id) || "viewer";

        for (const existingBoardId of Array.from(socket.data.boardIds)) {
          if (existingBoardId !== boardId) {
            removeSocketFromBoard(socket, existingBoardId);
            socket.data.boardIds.delete(existingBoardId);
          }
        }

        await socket.join(`board:${boardId}`);
        socket.data.boardIds.add(boardId);

        if (!boardPresence.has(boardId)) {
          boardPresence.set(boardId, new Map());
        }
        boardPresence.get(boardId).set(socket.id, {
          socketId: socket.id,
          userId: user._id,
          name: user.name,
          avatarUrl: user.avatarUrl,
          role,
          color: user.color,
        });

        broadcastPresence(boardId);
        if (typeof ack === "function") {
          ack({ ok: true, role });
        }
      } catch {
        if (typeof ack === "function") {
          ack({ ok: false, error: "Unable to join board collaboration" });
        }
      }
    });

    socket.on("board:leave", (rawPayload) => {
      const parsed = joinSchema.safeParse(rawPayload);
      if (!parsed.success) {
        return;
      }
      const { boardId } = parsed.data;
      if (socket.data.boardIds.has(boardId)) {
        removeSocketFromBoard(socket, boardId);
        socket.data.boardIds.delete(boardId);
      }
    });

    socket.on("board:cursor", async (rawPayload) => {
      const parsed = cursorSchema.safeParse(rawPayload);
      if (!parsed.success) {
        return;
      }
      const { boardId, x, y } = parsed.data;
      if (!socket.data.boardIds.has(boardId)) {
        return;
      }

      try {
        const board = await Board.findById(boardId)
          .select("ownerId members visibility")
          .lean();
        if (!board || !canReadBoard(board, user._id)) {
          removeSocketFromBoard(socket, boardId);
          socket.data.boardIds.delete(boardId);
          return;
        }

        socket.to(`board:${boardId}`).emit("board:cursor", {
          boardId,
          socketId: socket.id,
          userId: user._id,
          name: user.name,
          color: user.color,
          x,
          y,
        });
      } catch {
        return;
      }
    });

    socket.on("board:items", async (rawPayload, ack) => {
      const parsed = itemsSyncSchema.safeParse(rawPayload);
      if (!parsed.success) {
        if (typeof ack === "function") {
          ack({ ok: false, error: "Invalid board items payload" });
        }
        return;
      }

      const { boardId, items } = parsed.data;
      if (!socket.data.boardIds.has(boardId)) {
        if (typeof ack === "function") {
          ack({ ok: false, error: "Join the board before syncing items" });
        }
        return;
      }

      try {
        const updated = await updateBoardForUser(boardId, user._id, { items });
        socket.to(`board:${boardId}`).emit("board:items", {
          boardId,
          items: updated.items,
          senderId: user._id,
          senderSocketId: socket.id,
        });
        if (typeof ack === "function") {
          ack({ ok: true });
        }
      } catch (err) {
        if (typeof ack === "function") {
          ack({ ok: false, error: err?.message || "Unable to sync items" });
        }
      }
    });

    socket.on("disconnect", () => {
      for (const boardId of Array.from(socket.data.boardIds)) {
        removeSocketFromBoard(socket, boardId);
      }
      socket.data.boardIds.clear();
    });
  });

  ioInstance = io;
  return io;
}
