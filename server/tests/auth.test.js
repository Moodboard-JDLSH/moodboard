import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import bcrypt from "bcrypt";

process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/moodboard_test";
process.env.JWT_SECRET = "test-suite-jwt-secret-minimum-32-chars";

const {
  AUTH_COOKIE_NAME,
  MAX_AVATAR_BYTES,
  deleteUserAccount,
  detectAvatarImage,
  loginUser,
  registerUser,
  signAuthToken,
  updateUserProfile,
  verifyAuthToken,
} = await import("../src/services/authService.js");
const { optionalAuth, requireAuth } = await import("../src/middleware/auth.js");
const { UPLOADS_DIR } = await import("../src/middleware/upload.js");
const { Board } = await import("../src/models/Board.js");
const { Comment } = await import("../src/models/Comment.js");
const { Follow } = await import("../src/models/Follow.js");
const { Like } = await import("../src/models/Like.js");
const { Save } = await import("../src/models/Save.js");
const { User } = await import("../src/models/User.js");

const PNG_HEADER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const JPEG_HEADER = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]);
const WEBP_HEADER = Buffer.from([
  0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);
const GIF_HEADER = Buffer.from("GIF89a000000", "ascii");

test("signAuthToken and verifyAuthToken round-trip userId and reject invalid tokens", () => {
  const userId = "65f000000000000000000101";
  const token = signAuthToken(userId);
  const payload = verifyAuthToken(token);
  assert.equal(payload.sub, userId);

  assert.throws(() => verifyAuthToken(`${token}tampered`));
});

test("registerUser hashes password and returns generic conflict error for duplicate email", async (t) => {
  const password = "StrongPassword123!";
  let storedUser = null;

  t.mock.method(User, "findOne", async () => null);
  t.mock.method(User, "create", async (doc) => {
    storedUser = { _id: "65f000000000000000000102", ...doc };
    return storedUser;
  });

  const created = await registerUser({
    name: "  Alex Rivera  ",
    email: "Alex@Example.com",
    password,
  });

  assert.equal(created.user.name, "Alex Rivera");
  assert.equal(created.user.email, "alex@example.com");
  assert.notEqual(created.user.passwordHash, password);
  assert.equal(await bcrypt.compare(password, created.user.passwordHash), true);
  assert.equal(verifyAuthToken(created.token).sub, "65f000000000000000000102");

  t.mock.restoreAll();
  t.mock.method(User, "findOne", async () => ({ _id: "existing" }));

  await assert.rejects(
    () =>
      registerUser({
        name: "Alex Rivera",
        email: "alex@example.com",
        password,
      }),
    (err) =>
      err.statusCode === 409 &&
      err.message === "Unable to create account with this email",
  );
});

test("loginUser returns generic 401 error for unknown email or wrong password", async (t) => {
  const passwordHash = await bcrypt.hash("CorrectPass123!", 10);

  t.mock.method(User, "findOne", async () => null);
  await assert.rejects(
    () => loginUser({ email: "nobody@example.com", password: "AnyPassword123!" }),
    (err) =>
      err.statusCode === 401 && err.message === "Email or password is incorrect",
  );

  t.mock.restoreAll();
  t.mock.method(User, "findOne", async () => ({
    _id: "65f000000000000000000103",
    email: "maya@example.com",
    passwordHash,
  }));

  await assert.rejects(
    () => loginUser({ email: "maya@example.com", password: "WrongPassword!" }),
    (err) =>
      err.statusCode === 401 && err.message === "Email or password is incorrect",
  );

  const success = await loginUser({
    email: "MAYA@example.com",
    password: "CorrectPass123!",
  });
  assert.equal(verifyAuthToken(success.token).sub, "65f000000000000000000103");
});

test("requireAuth and optionalAuth enforce cookie authentication", async (t) => {
  const missingReq = { cookies: {} };
  let nextErr = null;
  await requireAuth(missingReq, {}, (err) => {
    nextErr = err;
  });
  assert.equal(nextErr?.statusCode, 401);
  assert.equal(nextErr?.message, "Authentication required");

  const optionalReq = { cookies: {} };
  let optionalErr = "unset";
  await optionalAuth(optionalReq, {}, (err) => {
    optionalErr = err;
  });
  assert.equal(optionalErr, undefined);
  assert.equal(optionalReq.user, null);

  const userDoc = { _id: "65f000000000000000000104", name: "Sora" };
  t.mock.method(User, "findById", async () => userDoc);

  const validToken = signAuthToken(userDoc._id);
  const authedReq = { cookies: { [AUTH_COOKIE_NAME]: validToken } };
  let authedErr = "unset";
  await requireAuth(authedReq, {}, (err) => {
    authedErr = err;
  });
  assert.equal(authedErr, undefined);
  assert.deepEqual(authedReq.user, userDoc);
});

test("detectAvatarImage accepts png, jpg, webp and rejects gif or short buffers", () => {
  assert.deepEqual(detectAvatarImage(PNG_HEADER), {
    ext: "png",
    mimeType: "image/png",
  });
  assert.deepEqual(detectAvatarImage(JPEG_HEADER), {
    ext: "jpg",
    mimeType: "image/jpeg",
  });
  assert.deepEqual(detectAvatarImage(WEBP_HEADER), {
    ext: "webp",
    mimeType: "image/webp",
  });
  assert.equal(detectAvatarImage(GIF_HEADER), null);
  assert.equal(detectAvatarImage(Buffer.from([1, 2, 3])), null);
});

test("updateUserProfile validates avatar type and size and cleans up old avatar on replace/remove", async (t) => {
  const userId = "65f000000000000000000105";
  const userDoc = {
    _id: userId,
    name: "Mina",
    avatarUrl: "",
    async save() {
      return this;
    },
  };

  t.mock.method(User, "findById", async () => userDoc);
  t.mock.method(User, "exists", async () => null);
  t.mock.method(Board, "exists", async () => null);

  await assert.rejects(
    () =>
      updateUserProfile(userId, {
        avatarFile: { buffer: Buffer.alloc(MAX_AVATAR_BYTES + 1) },
      }),
    (err) => err.statusCode === 400 && err.message.includes("2 MB"),
  );

  await assert.rejects(
    () =>
      updateUserProfile(userId, {
        avatarFile: { buffer: GIF_HEADER },
      }),
    (err) => err.statusCode === 400 && err.message.includes("PNG, JPG, or WebP"),
  );

  const updated = await updateUserProfile(userId, {
    name: "Mina Lee",
    avatarFile: { buffer: PNG_HEADER },
  });
  assert.equal(updated.name, "Mina Lee");
  assert.match(updated.avatarUrl, /^\/uploads\/[0-9a-f-]+\.png$/);

  const firstFilename = updated.avatarUrl.replace("/uploads/", "");
  const firstFilePath = path.join(UPLOADS_DIR, firstFilename);
  const stat = await fs.stat(firstFilePath);
  assert.equal(stat.isFile(), true);

  const replaced = await updateUserProfile(userId, {
    avatarFile: { buffer: JPEG_HEADER },
  });
  assert.match(replaced.avatarUrl, /^\/uploads\/[0-9a-f-]+\.jpg$/);
  await assert.rejects(() => fs.stat(firstFilePath));

  const secondFilename = replaced.avatarUrl.replace("/uploads/", "");
  const secondFilePath = path.join(UPLOADS_DIR, secondFilename);

  const removed = await updateUserProfile(userId, { removeAvatar: true });
  assert.equal(removed.avatarUrl, "");
  await assert.rejects(() => fs.stat(secondFilePath));
});

test("deleteUserAccount validates password and confirmation, transfers shared boards, and cleans up user data", async (t) => {
  const userId = "65f000000000000000000106";
  const editorId = "65f000000000000000000107";
  const viewerId = "65f000000000000000000108";
  const passwordHash = await bcrypt.hash("MySecret123!", 10);

  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const avatarFile = "test-delete-avatar.png";
  const soloUploadFile = "test-delete-solo.png";
  const keptUploadFile = "test-delete-kept.png";
  await fs.writeFile(path.join(UPLOADS_DIR, avatarFile), PNG_HEADER);
  await fs.writeFile(path.join(UPLOADS_DIR, soloUploadFile), PNG_HEADER);
  await fs.writeFile(path.join(UPLOADS_DIR, keptUploadFile), PNG_HEADER);

  t.after(async () => {
    await fs.unlink(path.join(UPLOADS_DIR, avatarFile)).catch(() => {});
    await fs.unlink(path.join(UPLOADS_DIR, soloUploadFile)).catch(() => {});
    await fs.unlink(path.join(UPLOADS_DIR, keptUploadFile)).catch(() => {});
  });

  const userDoc = {
    _id: userId,
    passwordHash,
    avatarUrl: `/uploads/${avatarFile}`,
  };

  let sharedSaved = false;
  const sharedBoard = {
    _id: "65f000000000000000000201",
    ownerId: userId,
    members: [
      { userId, role: "owner" },
      { userId: viewerId, role: "viewer" },
      { userId: editorId, role: "editor" },
    ],
    items: [],
    async save() {
      sharedSaved = true;
      return this;
    },
  };

  const soloBoard = {
    _id: "65f000000000000000000202",
    ownerId: userId,
    members: [{ userId, role: "owner" }],
    items: [
      { type: "image", src: `/uploads/${soloUploadFile}` },
      { type: "image", src: `/uploads/${keptUploadFile}` },
    ],
  };

  const calls = {
    boardUpdates: [],
    boardDeletes: [],
    commentDeletes: [],
    likeDeletes: [],
    saveDeletes: [],
    followDeletes: [],
    userDeletes: [],
  };

  t.mock.method(User, "findById", async () => userDoc);
  t.mock.method(Board, "find", async () => [sharedBoard, soloBoard]);
  t.mock.method(Board, "updateMany", async (filter, update) => {
    calls.boardUpdates.push({ filter, update });
    return { modifiedCount: 1 };
  });
  t.mock.method(Board, "deleteMany", async (filter) => {
    calls.boardDeletes.push(filter);
    return { deletedCount: 1 };
  });
  t.mock.method(Comment, "deleteMany", async (filter) => {
    calls.commentDeletes.push(filter);
    return { deletedCount: 1 };
  });
  t.mock.method(Like, "deleteMany", async (filter) => {
    calls.likeDeletes.push(filter);
    return { deletedCount: 1 };
  });
  t.mock.method(Save, "deleteMany", async (filter) => {
    calls.saveDeletes.push(filter);
    return { deletedCount: 1 };
  });
  t.mock.method(Follow, "deleteMany", async (filter) => {
    calls.followDeletes.push(filter);
    return { deletedCount: 1 };
  });
  t.mock.method(User, "deleteOne", async (filter) => {
    calls.userDeletes.push(filter);
    return { deletedCount: 1 };
  });
  t.mock.method(User, "exists", async () => null);
  t.mock.method(Board, "exists", async (query) =>
    query["items.src"] === `/uploads/${keptUploadFile}` ? { _id: "other" } : null,
  );

  await assert.rejects(
    () =>
      deleteUserAccount(userId, {
        password: "MySecret123!",
        confirmation: "WRONG",
      }),
    (err) => err.statusCode === 400,
  );

  await assert.rejects(
    () =>
      deleteUserAccount(userId, {
        password: "WrongPassword!",
        confirmation: "DELETE",
      }),
    (err) => err.statusCode === 401,
  );

  const result = await deleteUserAccount(userId, {
    password: "MySecret123!",
    confirmation: "DELETE",
  });
  assert.deepEqual(result, { ok: true });

  assert.equal(sharedSaved, true);
  assert.equal(String(sharedBoard.ownerId), editorId);
  assert.deepEqual(sharedBoard.members, [
    { userId: viewerId, role: "viewer" },
    { userId: editorId, role: "owner" },
  ]);

  assert.equal(calls.boardDeletes.length, 1);
  assert.deepEqual(calls.boardDeletes[0]._id.$in, [soloBoard._id]);
  assert.equal(calls.boardUpdates.length, 2);
  assert.equal(calls.commentDeletes.length, 1);
  assert.equal(calls.likeDeletes.length, 1);
  assert.equal(calls.saveDeletes.length, 1);
  assert.equal(calls.followDeletes.length, 1);
  assert.equal(calls.userDeletes.length, 1);

  await assert.rejects(() => fs.stat(path.join(UPLOADS_DIR, avatarFile)));
  await assert.rejects(() => fs.stat(path.join(UPLOADS_DIR, soloUploadFile)));
  const keptStat = await fs.stat(path.join(UPLOADS_DIR, keptUploadFile));
  assert.equal(keptStat.isFile(), true);
});
