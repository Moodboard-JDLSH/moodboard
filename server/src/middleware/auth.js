import { AppError } from "./errorHandler.js";
import { User } from "../models/User.js";
import { AUTH_COOKIE_NAME, verifyAuthToken } from "../services/authService.js";

async function resolveUserFromRequest(req) {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token || typeof token !== "string") {
    return null;
  }

  try {
    const payload = verifyAuthToken(token);
    if (!payload?.sub) {
      return null;
    }
    const user = await User.findById(payload.sub);
    return user || null;
  } catch {
    return null;
  }
}

export async function requireAuth(req, _res, next) {
  const user = await resolveUserFromRequest(req);
  if (!user) {
    return next(new AppError(401, "Authentication required"));
  }
  req.user = user;
  return next();
}

export async function optionalAuth(req, _res, next) {
  req.user = await resolveUserFromRequest(req);
  return next();
}
