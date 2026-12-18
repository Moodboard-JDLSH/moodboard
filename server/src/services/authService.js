import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { env } from "../config/env.js";
import { AppError } from "../middleware/errorHandler.js";
import { UPLOADS_DIR } from "../middleware/upload.js";
import { Board } from "../models/Board.js";
import { Comment } from "../models/Comment.js";
import { Follow } from "../models/Follow.js";
import { Like } from "../models/Like.js";
import { Save } from "../models/Save.js";
import { Upload } from "../models/Upload.js";
import { User } from "../models/User.js";
import { sanitizeText } from "./sanitizeService.js";

export const AUTH_COOKIE_NAME = "moodboard_token";
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const BCRYPT_ROUNDS = 10;
const COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const UPLOAD_URL_PREFIX = "/uploads/";
const dummyHashPromise = bcrypt.hash(
  crypto.randomBytes(16).toString("hex"),
  BCRYPT_ROUNDS,
);

export function getAuthCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    path: "/",
    maxAge: COOKIE_MAX_AGE_MS,
  };
}

export function getClearCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    path: "/",
  };
}

export function signAuthToken(userId) {
  return jwt.sign({ sub: String(userId) }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

export function verifyAuthToken(token) {
  return jwt.verify(token, env.JWT_SECRET);
}

export function detectAvatarImage(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: "png", mimeType: "image/png" };
  }

  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: "jpg", mimeType: "image/jpeg" };
  }

  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { ext: "webp", mimeType: "image/webp" };
  }

  return null;
}

function resolveLocalUploadPath(uploadUrl) {
  if (typeof uploadUrl !== "string" || !uploadUrl.startsWith(UPLOAD_URL_PREFIX)) {
    return null;
  }
  const filename = uploadUrl.slice(UPLOAD_URL_PREFIX.length);
  if (!filename || filename.includes("/") || filename.includes("\\") || filename.includes("..")) {
    return null;
  }
  const uploadsRoot = path.resolve(UPLOADS_DIR);
  const resolved = path.resolve(uploadsRoot, filename);
  if (!resolved.startsWith(`${uploadsRoot}${path.sep}`)) {
    return null;
  }
  return resolved;
}

async function saveValidatedAvatar(file) {
  if (!file || !Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
    throw new AppError(400, "Profile picture file is required");
  }

  if (file.buffer.length > MAX_AVATAR_BYTES) {
    throw new AppError(400, "Profile picture must be 2 MB or smaller");
  }

  const detected = detectAvatarImage(file.buffer);
  if (!detected) {
    throw new AppError(400, "Profile picture must be a valid PNG, JPG, or WebP image");
  }

  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const filename = `${crypto.randomUUID()}.${detected.ext}`;
  const targetPath = path.join(UPLOADS_DIR, filename);
  await fs.writeFile(targetPath, file.buffer);
  return `${UPLOAD_URL_PREFIX}${filename}`;
}

async function removeUnreferencedUploads(urls) {
  const uniqueUrls = Array.from(new Set(urls.filter((url) => resolveLocalUploadPath(url))));
  for (const url of uniqueUrls) {
    const [usedByUser, usedByBoard] = await Promise.all([
      User.exists({ avatarUrl: url }),
      Board.exists({ "items.src": url }),
    ]);
    if (usedByUser || usedByBoard) {
      continue;
    }
    const targetPath = resolveLocalUploadPath(url);
    if (!targetPath) {
      continue;
    }
    try {
      await fs.unlink(targetPath);
    } catch (err) {
      if (err?.code !== "ENOENT") {
        throw err;
      }
    }
    if (mongoose.connection.readyState === 1) {
      await Upload.deleteOne({ filename: path.basename(targetPath) }).catch(() => {});
    }
  }
}

export async function registerUser({ name, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const cleanName = sanitizeText(name);

  if (cleanName.length < 2) {
    throw new AppError(400, "Name must be at least 2 characters");
  }

  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new AppError(409, "Unable to create account with this email");
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await User.create({
    name: cleanName,
    email: normalizedEmail,
    passwordHash,
  });

  const token = signAuthToken(user._id);
  return { user, token };
}

export async function loginUser({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });
  const hashToCompare = user ? user.passwordHash : await dummyHashPromise;
  const isPasswordValid = await bcrypt.compare(password, hashToCompare);

  if (!user || !isPasswordValid) {
    throw new AppError(401, "Email or password is incorrect");
  }

  const token = signAuthToken(user._id);
  return { user, token };
}

export async function updateUserProfile(
  userId,
  { name, removeAvatar = false, avatarFile = null },
) {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError(404, "User not found");
  }

  if (name === undefined && !removeAvatar && !avatarFile) {
    throw new AppError(400, "At least one profile change must be provided");
  }

  if (name !== undefined) {
    const cleanName = sanitizeText(name);
    if (cleanName.length < 2) {
      throw new AppError(400, "Name must be at least 2 characters");
    }
    user.name = cleanName;
  }

  const previousAvatarUrl = user.avatarUrl || "";
  let newlySavedUrl = "";

  if (avatarFile) {
    newlySavedUrl = await saveValidatedAvatar(avatarFile);
    user.avatarUrl = newlySavedUrl;
  } else if (removeAvatar) {
    user.avatarUrl = "";
  }

  try {
    await user.save();
  } catch (err) {
    if (newlySavedUrl) {
      const targetPath = resolveLocalUploadPath(newlySavedUrl);
      if (targetPath) {
        await fs.unlink(targetPath).catch(() => {});
      }
    }
    throw err;
  }

  if (previousAvatarUrl && previousAvatarUrl !== user.avatarUrl) {
    await removeUnreferencedUploads([previousAvatarUrl]);
  }

  return user;
}

export async function deleteUserAccount(userId, { password, confirmation }) {
  if (confirmation !== "DELETE") {
    throw new AppError(400, "Type DELETE to confirm account deletion");
  }

  const user = await User.findById(userId);
  if (!user) {
    throw new AppError(404, "User not found");
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  if (!isPasswordValid) {
    throw new AppError(401, "Password is incorrect");
  }

  const uid = String(userId);
  const ownedBoards = await Board.find({ ownerId: userId });
  const soloBoards = [];
  const sharedBoards = [];

  for (const board of ownedBoards) {
    const otherMembers = (board.members || []).filter(
      (entry) => String(entry.userId) !== uid,
    );
    if (otherMembers.length > 0) {
      sharedBoards.push({ board, otherMembers });
    } else {
      soloBoards.push(board);
    }
  }

  for (const { board, otherMembers } of sharedBoards) {
    const successor =
      otherMembers.find((entry) => entry.role === "editor") || otherMembers[0];
    board.ownerId = successor.userId;
    board.members = otherMembers.map((entry) => ({
      userId: entry.userId,
      role: String(entry.userId) === String(successor.userId) ? "owner" : entry.role,
    }));
    await board.save();
  }

  await Board.updateMany(
    { ownerId: { $ne: userId }, "members.userId": userId },
    { $pull: { members: { userId } } },
  );

  const soloBoardIds = soloBoards.map((board) => board._id);
  const uploadCandidates = [];
  if (user.avatarUrl) {
    uploadCandidates.push(user.avatarUrl);
  }
  for (const board of soloBoards) {
    for (const item of board.items || []) {
      if (item.type === "image" && item.src) {
        uploadCandidates.push(item.src);
      }
    }
  }

  if (soloBoardIds.length > 0) {
    await Promise.all([
      Board.deleteMany({ _id: { $in: soloBoardIds } }),
      Board.updateMany(
        { remixOf: { $in: soloBoardIds } },
        { $set: { remixOf: null } },
      ),
    ]);
  }

  const boardFilter = soloBoardIds.length > 0 ? [{ boardId: { $in: soloBoardIds } }] : [];

  await Promise.all([
    Comment.deleteMany({ $or: [{ userId }, ...boardFilter] }),
    Like.deleteMany({ $or: [{ userId }, ...boardFilter] }),
    Save.deleteMany({ $or: [{ userId }, ...boardFilter] }),
    Follow.deleteMany({ $or: [{ followerId: userId }, { followingId: userId }] }),
    User.deleteOne({ _id: userId }),
  ]);

  await removeUnreferencedUploads(uploadCandidates);

  return { ok: true };
}
