import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import jwt from "jsonwebtoken";

process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/moodboard_test";
process.env.JWT_SECRET = "test-suite-jwt-secret-minimum-32-chars";

const { authorizeUploadAccess } = await import("../src/services/uploadService.js");
const { serveUploadedImage } = await import("../src/controllers/uploadController.js");
const { getBoardByShareToken } = await import("../src/services/collabService.js");
const { UPLOADS_DIR } = await import("../src/middleware/upload.js");
const { Board } = await import("../src/models/Board.js");
const { Comment } = await import("../src/models/Comment.js");
const { Upload } = await import("../src/models/Upload.js");
const { User } = await import("../src/models/User.js");

const OWNER_ID = "65f000000000000000000601";
const MEMBER_ID = "65f000000000000000000602";
const OTHER_ID = "65f000000000000000000603";
const BOARD_ID = "65f000000000000000000701";
const OTHER_BOARD_ID = "65f000000000000000000702";

const PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

test("authorizeUploadAccess enforces public, share-link, avatar, and private board permissions", async (t) => {
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const filename = "test-perm-upload.png";
  const filePath = path.join(UPLOADS_DIR, filename);
  await fs.writeFile(filePath, PNG_BYTES);
  t.after(async () => {
    await fs.unlink(filePath).catch(() => {});
  });

  t.mock.method(User, "exists", async () => null);
  t.mock.method(Board, "exists", async () => null);
  t.mock.method(Upload, "findOne", () => ({
    async lean() {
      return null;
    },
  }));

  await assert.rejects(
    () => authorizeUploadAccess(filename, { userId: null }),
    (err) => err.statusCode === 401,
  );
  await assert.rejects(
    () => authorizeUploadAccess(filename, { userId: OTHER_ID }),
    (err) => err.statusCode === 403,
  );

  t.mock.restoreAll();
  t.mock.method(User, "exists", async () => null);
  t.mock.method(Board, "exists", async (query) => {
    if (query.visibility === "public") {
      return { _id: BOARD_ID };
    }
    return null;
  });

  const publicAnon = await authorizeUploadAccess(filename, { userId: null });
  assert.equal(publicAnon.allowed, true);
  assert.equal(publicAnon.isPublic, true);

  const publicOther = await authorizeUploadAccess(filename, { userId: OTHER_ID });
  assert.equal(publicOther.allowed, true);
  assert.equal(publicOther.isPublic, true);

  t.mock.restoreAll();
  t.mock.method(User, "exists", async () => null);
  t.mock.method(Board, "exists", async (query) => {
    if (query.visibility === "public") {
      return null;
    }
    if (query._id === BOARD_ID) {
      return { _id: BOARD_ID };
    }
    if (query.$or) {
      const uid = query.$or[0]?.ownerId;
      if (uid === OWNER_ID || uid === MEMBER_ID) {
        return { _id: BOARD_ID };
      }
    }
    return null;
  });
  t.mock.method(Upload, "findOne", () => ({
    async lean() {
      return null;
    },
  }));

  const validShareToken = jwt.sign(
    { purpose: "board-share", boardId: BOARD_ID },
    process.env.JWT_SECRET,
    { expiresIn: "1h" },
  );
  const wrongBoardToken = jwt.sign(
    { purpose: "board-share", boardId: OTHER_BOARD_ID },
    process.env.JWT_SECRET,
    { expiresIn: "1h" },
  );

  const shareAllowed = await authorizeUploadAccess(filename, {
    userId: null,
    shareToken: validShareToken,
  });
  assert.equal(shareAllowed.allowed, true);
  assert.equal(shareAllowed.isPublic, false);

  await assert.rejects(
    () =>
      authorizeUploadAccess(filename, {
        userId: null,
        shareToken: wrongBoardToken,
      }),
    (err) => err.statusCode === 401,
  );

  const ownerAllowed = await authorizeUploadAccess(filename, { userId: OWNER_ID });
  assert.equal(ownerAllowed.allowed, true);
  assert.equal(ownerAllowed.isPublic, false);

  const memberAllowed = await authorizeUploadAccess(filename, { userId: MEMBER_ID });
  assert.equal(memberAllowed.allowed, true);
  assert.equal(memberAllowed.isPublic, false);

  await assert.rejects(
    () => authorizeUploadAccess(filename, { userId: OTHER_ID }),
    (err) => err.statusCode === 403,
  );

  t.mock.restoreAll();
  t.mock.method(User, "exists", async () => ({ _id: OWNER_ID }));
  const avatarAllowed = await authorizeUploadAccess(filename, { userId: null });
  assert.equal(avatarAllowed.allowed, true);
  assert.equal(avatarAllowed.isPublic, true);
});

test("authorizeUploadAccess immediately revokes access on Public -> Private and restores on Private -> Public", async (t) => {
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const filename = "test-transition-upload.png";
  const filePath = path.join(UPLOADS_DIR, filename);
  await fs.writeFile(filePath, PNG_BYTES);
  t.after(async () => {
    await fs.unlink(filePath).catch(() => {});
  });

  const boards = [
    {
      _id: BOARD_ID,
      ownerId: OWNER_ID,
      members: [{ userId: OWNER_ID, role: "owner" }, { userId: MEMBER_ID, role: "viewer" }],
      visibility: "public",
      items: [{ src: `/uploads/${filename}` }],
    },
  ];

  t.mock.method(User, "exists", async () => null);
  t.mock.method(Board, "exists", async (query) => {
    return (
      boards.find((b) => {
        if (query.visibility && b.visibility !== query.visibility) {
          return false;
        }
        if (query._id && b._id !== query._id) {
          return false;
        }
        if (query["items.src"] && !b.items.some((i) => i.src === query["items.src"])) {
          return false;
        }
        if (query.$or) {
          const uid = query.$or[0]?.ownerId;
          const isOwner = b.ownerId === uid;
          const isMember = b.members.some((m) => m.userId === uid);
          if (!isOwner && !isMember) {
            return false;
          }
        }
        return true;
      }) || null
    );
  });
  t.mock.method(Upload, "findOne", () => ({
    async lean() {
      return { filename, uploaderId: OWNER_ID, boardId: BOARD_ID };
    },
  }));
  t.mock.method(Board, "findById", () => ({
    select() {
      return {
        async lean() {
          return boards[0];
        },
      };
    },
  }));

  assert.equal((await authorizeUploadAccess(filename, { userId: null })).allowed, true);
  assert.equal((await authorizeUploadAccess(filename, { userId: OTHER_ID })).allowed, true);

  boards[0].visibility = "private";

  await assert.rejects(
    () => authorizeUploadAccess(filename, { userId: null }),
    (err) => err.statusCode === 401,
  );
  await assert.rejects(
    () => authorizeUploadAccess(filename, { userId: OTHER_ID }),
    (err) => err.statusCode === 403,
  );
  assert.equal((await authorizeUploadAccess(filename, { userId: OWNER_ID })).allowed, true);
  assert.equal((await authorizeUploadAccess(filename, { userId: MEMBER_ID })).allowed, true);

  boards[0].visibility = "public";
  assert.equal((await authorizeUploadAccess(filename, { userId: null })).allowed, true);
  assert.equal((await authorizeUploadAccess(filename, { userId: OTHER_ID })).allowed, true);
});

test("authorizeUploadAccess keeps shared image accessible while another board is public and denies when all become private", async (t) => {
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const filename = "test-shared-upload.png";
  const filePath = path.join(UPLOADS_DIR, filename);
  await fs.writeFile(filePath, PNG_BYTES);
  t.after(async () => {
    await fs.unlink(filePath).catch(() => {});
  });

  const boards = [
    {
      _id: BOARD_ID,
      ownerId: OWNER_ID,
      members: [],
      visibility: "private",
      items: [{ src: `/uploads/${filename}` }],
    },
    {
      _id: OTHER_BOARD_ID,
      ownerId: OWNER_ID,
      members: [],
      visibility: "public",
      items: [{ src: `/uploads/${filename}` }],
    },
  ];

  t.mock.method(User, "exists", async () => null);
  t.mock.method(Board, "exists", async (query) => {
    return (
      boards.find((b) => {
        if (query.visibility && b.visibility !== query.visibility) {
          return false;
        }
        if (query["items.src"] && !b.items.some((i) => i.src === query["items.src"])) {
          return false;
        }
        if (query.$or) {
          const uid = query.$or[0]?.ownerId;
          if (b.ownerId !== uid && !b.members.some((m) => m.userId === uid)) {
            return false;
          }
        }
        return true;
      }) || null
    );
  });
  t.mock.method(Upload, "findOne", () => ({
    async lean() {
      return null;
    },
  }));

  assert.equal((await authorizeUploadAccess(filename, { userId: OTHER_ID })).allowed, true);

  boards[1].visibility = "private";
  await assert.rejects(
    () => authorizeUploadAccess(filename, { userId: OTHER_ID }),
    (err) => err.statusCode === 403,
  );
  await assert.rejects(
    () => authorizeUploadAccess(filename, { userId: null }),
    (err) => err.statusCode === 401,
  );
});

test("authorizeUploadAccess does not expose unreferenced upload on a public board to unrelated users", async (t) => {
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const filename = "test-removed-upload.png";
  const filePath = path.join(UPLOADS_DIR, filename);
  await fs.writeFile(filePath, PNG_BYTES);
  t.after(async () => {
    await fs.unlink(filePath).catch(() => {});
  });

  t.mock.method(User, "exists", async () => null);
  t.mock.method(Board, "exists", async () => null);
  t.mock.method(Upload, "findOne", () => ({
    async lean() {
      return { filename, uploaderId: OWNER_ID, boardId: BOARD_ID };
    },
  }));
  t.mock.method(Board, "findById", () => ({
    select() {
      return {
        async lean() {
          return {
            _id: BOARD_ID,
            ownerId: OWNER_ID,
            members: [],
            visibility: "public",
          };
        },
      };
    },
  }));

  await assert.rejects(
    () => authorizeUploadAccess(filename, { userId: OTHER_ID }),
    (err) => err.statusCode === 403,
  );
  assert.equal((await authorizeUploadAccess(filename, { userId: OWNER_ID })).allowed, true);
});

test("serveUploadedImage sets strict anti-cache headers and disables sendFile etag/lastModified", async (t) => {
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const filename = "test-headers-upload.png";
  const filePath = path.join(UPLOADS_DIR, filename);
  await fs.writeFile(filePath, PNG_BYTES);
  t.after(async () => {
    await fs.unlink(filePath).catch(() => {});
  });

  t.mock.method(User, "exists", async () => null);
  t.mock.method(Board, "exists", async (query) =>
    query.visibility === "public" ? { _id: BOARD_ID } : null,
  );

  const headers = {};
  let sendFileArgs = null;
  const req = { params: { filename }, query: {}, user: null };
  const res = {
    setHeader(key, value) {
      headers[key.toLowerCase()] = value;
    },
    sendFile(targetPath, options) {
      sendFileArgs = { targetPath, options };
    },
  };

  await serveUploadedImage(req, res);

  assert.equal(headers["cache-control"], "private, no-store, max-age=0");
  assert.equal(headers["pragma"], "no-cache");
  assert.equal(headers["expires"], "0");
  assert.equal(headers["vary"], "Cookie");
  assert.equal(headers["x-content-type-options"], "nosniff");
  assert.equal(sendFileArgs.options.cacheControl, false);
  assert.equal(sendFileArgs.options.etag, false);
  assert.equal(sendFileArgs.options.lastModified, false);
});

test("getBoardByShareToken appends share token to local uploaded image URLs", async (t) => {
  const token = jwt.sign(
    { purpose: "board-share", boardId: BOARD_ID },
    process.env.JWT_SECRET,
    { expiresIn: "1h" },
  );

  t.mock.method(Board, "findById", () => ({
    async populate() {
      return {
        _id: BOARD_ID,
        title: "Private Shared",
        category: "uiux",
        visibility: "private",
        backgroundColor: "#ffffff",
        tags: ["shared"],
        items: [
          {
            id: "img-1",
            type: "image",
            src: "/uploads/local-photo.png",
            text: "Local",
            x: 10,
            y: 10,
            width: 200,
            height: 150,
            rotation: 0,
            z: 1,
          },
          {
            id: "img-2",
            type: "image",
            src: "https://example.com/ext.png",
            text: "Ext",
            x: 20,
            y: 20,
            width: 200,
            height: 150,
            rotation: 0,
            z: 2,
          },
        ],
        ownerId: { _id: OWNER_ID, name: "Owner", avatarUrl: "" },
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    },
  }));

  t.mock.method(Comment, "find", () => ({
    sort() {
      return this;
    },
    limit() {
      return this;
    },
    async populate() {
      return [];
    },
  }));

  const res = await getBoardByShareToken(token);
  assert.equal(
    res.board.items[0].src,
    `/uploads/local-photo.png?share=${encodeURIComponent(token)}`,
  );
  assert.equal(res.board.items[1].src, "https://example.com/ext.png");
  assert.equal(res.board.backgroundColor, "#ffffff");
});
