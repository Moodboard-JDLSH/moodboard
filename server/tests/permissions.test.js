import assert from "node:assert/strict";
import test from "node:test";

process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/moodboard_test";
process.env.JWT_SECRET = "test-suite-jwt-secret-minimum-32-chars";

const {
  canEditBoard,
  canReadBoard,
  deleteBoardForUser,
  getBoardById,
  getBoardRole,
  updateBoardForUser,
} = await import("../src/services/boardService.js");
const {
  deleteCommentOnBoard,
  inviteMemberToBoard,
} = await import("../src/services/collabService.js");
const {
  getPublicBoardDetail,
  toggleFollowCreator,
} = await import("../src/services/exploreService.js");
const { Board } = await import("../src/models/Board.js");
const { Comment } = await import("../src/models/Comment.js");

const OWNER_ID = "65f000000000000000000201";
const EDITOR_ID = "65f000000000000000000202";
const VIEWER_ID = "65f000000000000000000203";
const STRANGER_ID = "65f000000000000000000204";
const BOARD_ID = "65f000000000000000000301";

function createSampleBoard(visibility = "private") {
  return {
    _id: BOARD_ID,
    title: "Studio System",
    category: "uiux",
    ownerId: OWNER_ID,
    visibility,
    members: [
      { userId: OWNER_ID, role: "owner" },
      { userId: EDITOR_ID, role: "editor" },
      { userId: VIEWER_ID, role: "viewer" },
    ],
    items: [],
    tags: ["grid"],
    async save() {
      return this;
    },
    async deleteOne() {
      return true;
    },
    toJSON() {
      return {
        _id: this._id,
        title: this.title,
        category: this.category,
        ownerId: this.ownerId,
        visibility: this.visibility,
        members: this.members,
        items: this.items,
        tags: this.tags,
      };
    },
  };
}

test("board role helpers enforce owner, editor, viewer, and visibility rules", () => {
  const privateBoard = createSampleBoard("private");
  const publicBoard = createSampleBoard("public");

  assert.equal(getBoardRole(privateBoard, OWNER_ID), "owner");
  assert.equal(getBoardRole(privateBoard, EDITOR_ID), "editor");
  assert.equal(getBoardRole(privateBoard, VIEWER_ID), "viewer");
  assert.equal(getBoardRole(privateBoard, STRANGER_ID), null);
  assert.equal(getBoardRole(privateBoard, null), null);

  assert.equal(canReadBoard(privateBoard, VIEWER_ID), true);
  assert.equal(canReadBoard(privateBoard, STRANGER_ID), false);
  assert.equal(canReadBoard(publicBoard, STRANGER_ID), true);
  assert.equal(canReadBoard(publicBoard, null), true);

  assert.equal(canEditBoard(privateBoard, OWNER_ID), true);
  assert.equal(canEditBoard(privateBoard, EDITOR_ID), true);
  assert.equal(canEditBoard(privateBoard, VIEWER_ID), false);
  assert.equal(canEditBoard(publicBoard, STRANGER_ID), false);
});

test("board service enforces read, edit, visibility, and delete permissions", async (t) => {
  const board = createSampleBoard("private");
  t.mock.method(Board, "findById", async () => board);

  await assert.rejects(
    () => getBoardById(BOARD_ID, null),
    (err) => err.statusCode === 401,
  );
  await assert.rejects(
    () => getBoardById(BOARD_ID, STRANGER_ID),
    (err) => err.statusCode === 403,
  );

  const viewerRead = await getBoardById(BOARD_ID, VIEWER_ID);
  assert.equal(viewerRead.myRole, "viewer");

  await assert.rejects(
    () => updateBoardForUser(BOARD_ID, VIEWER_ID, { title: "Blocked" }),
    (err) => err.statusCode === 403,
  );

  await assert.rejects(
    () => updateBoardForUser(BOARD_ID, EDITOR_ID, { visibility: "public" }),
    (err) => err.statusCode === 403 && err.message.includes("owner"),
  );

  const editorUpdated = await updateBoardForUser(BOARD_ID, EDITOR_ID, { title: "Updated" });
  assert.equal(editorUpdated.title, "Updated");

  await assert.rejects(
    () => deleteBoardForUser(BOARD_ID, EDITOR_ID),
    (err) => err.statusCode === 403,
  );

  const deleted = await deleteBoardForUser(BOARD_ID, OWNER_ID);
  assert.equal(deleted.ok, true);
});

test("collab service restricts invites to owner and comment deletion to author or owner", async (t) => {
  const board = createSampleBoard("private");
  t.mock.method(Board, "findById", (id) => {
    if (id !== BOARD_ID) {
      return null;
    }
    return {
      ...board,
      select() {
        return board;
      },
    };
  });

  await assert.rejects(
    () => inviteMemberToBoard(BOARD_ID, EDITOR_ID, { email: "new@example.com", role: "viewer" }),
    (err) => err.statusCode === 403,
  );

  t.mock.method(Comment, "findOne", async () => ({
    _id: "65f000000000000000000401",
    boardId: BOARD_ID,
    userId: VIEWER_ID,
    async deleteOne() {
      return true;
    },
  }));

  await assert.rejects(
    () => deleteCommentOnBoard(BOARD_ID, "65f000000000000000000401", EDITOR_ID),
    (err) => err.statusCode === 403,
  );

  const deletedByAuthor = await deleteCommentOnBoard(
    BOARD_ID,
    "65f000000000000000000401",
    VIEWER_ID,
  );
  assert.equal(deletedByAuthor.ok, true);

  const deletedByOwner = await deleteCommentOnBoard(
    BOARD_ID,
    "65f000000000000000000401",
    OWNER_ID,
  );
  assert.equal(deletedByOwner.ok, true);
});

test("explore service hides private boards and blocks self-follow", async (t) => {
  t.mock.method(Board, "findOne", () => ({
    populate() {
      return this;
    },
    async lean() {
      return null;
    },
  }));

  await assert.rejects(
    () => getPublicBoardDetail(BOARD_ID, OWNER_ID),
    (err) => err.statusCode === 404,
  );

  await assert.rejects(
    () => toggleFollowCreator(OWNER_ID, OWNER_ID),
    (err) => err.statusCode === 400,
  );
});
