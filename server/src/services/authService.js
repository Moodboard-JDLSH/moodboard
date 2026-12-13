import crypto from "node:crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { AppError } from "../middleware/errorHandler.js";
import { User } from "../models/User.js";
import { sanitizeText } from "./sanitizeService.js";

export const AUTH_COOKIE_NAME = "moodboard_token";
const BCRYPT_ROUNDS = 10;
const COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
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
    throw new AppError(401, "Invalid email or password");
  }

  const token = signAuthToken(user._id);
  return { user, token };
}

export async function updateUserProfile(userId, { name, avatarUrl }) {
  const updates = {};

  if (name !== undefined) {
    const cleanName = sanitizeText(name);
    if (cleanName.length < 2) {
      throw new AppError(400, "Name must be at least 2 characters");
    }
    updates.name = cleanName;
  }

  if (avatarUrl !== undefined) {
    updates.avatarUrl = avatarUrl.trim();
  }

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: updates },
    { new: true, runValidators: true },
  );

  if (!user) {
    throw new AppError(404, "User not found");
  }

  return user;
}
