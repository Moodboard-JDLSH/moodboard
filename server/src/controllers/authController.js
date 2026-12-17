import {
  AUTH_COOKIE_NAME,
  deleteUserAccount,
  getAuthCookieOptions,
  getClearCookieOptions,
  loginUser,
  registerUser,
  updateUserProfile,
} from "../services/authService.js";

export async function register(req, res) {
  const { user, token } = await registerUser(req.body);
  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
  res.status(201).json({ user });
}

export async function login(req, res) {
  const { user, token } = await loginUser(req.body);
  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
  res.status(200).json({ user });
}

export function logout(_req, res) {
  res.clearCookie(AUTH_COOKIE_NAME, getClearCookieOptions());
  res.status(200).json({ ok: true });
}

export function me(req, res) {
  res.status(200).json({ user: req.user });
}

export async function updateMe(req, res) {
  const user = await updateUserProfile(req.user._id, {
    name: req.body.name,
    removeAvatar: Boolean(req.body.removeAvatar),
    avatarFile: req.file || null,
  });
  res.status(200).json({ user });
}

export async function deleteMe(req, res) {
  await deleteUserAccount(req.user._id, req.body);
  res.clearCookie(AUTH_COOKIE_NAME, getClearCookieOptions());
  res.status(200).json({ ok: true });
}
