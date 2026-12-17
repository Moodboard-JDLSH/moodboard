import assert from "node:assert/strict";
import test from "node:test";

process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/moodboard_test";
process.env.JWT_SECRET = "test-suite-jwt-secret-minimum-32-chars";

const { createBoardForUser, updateBoardForUser } = await import(
  "../src/services/boardService.js"
);
const { Board } = await import("../src/models/Board.js");

const OWNER_ID = "65f000000000000000000501";
const BOARD_ID = "65f000000000000000000502";

test("createBoardForUser persists backgroundColor and item fontSize safely", async (t) => {
  let createdDoc = null;
  t.mock.method(Board, "create", async (doc) => {
    createdDoc = {
      _id: BOARD_ID,
      ...doc,
      toJSON() {
        return { ...this };
      },
    };
    return createdDoc;
  });

  const board = await createBoardForUser(OWNER_ID, {
    title: "Studio Palette",
    category: "interior",
    backgroundColor: "#24201D",
    items: [
      {
        id: "text-1",
        type: "text",
        text: "Warm Minimal",
        x: 20,
        y: 30,
        width: 240,
        height: 100,
        rotation: 0,
        z: 1,
        fontSize: 36.4,
      },
      {
        id: "note-1",
        type: "note",
        src: "#ffe29a",
        text: "Note",
        x: 40,
        y: 50,
        width: 200,
        height: 140,
        rotation: 0,
        z: 2,
        fontSize: 500,
      },
    ],
  });

  assert.equal(board.backgroundColor, "#24201d");
  assert.equal(board.items[0].fontSize, 36);
  assert.equal(board.items[1].fontSize, 200);
});

test("updateBoardForUser validates backgroundColor and preserves default when omitted", async (t) => {
  const sampleBoard = {
    _id: BOARD_ID,
    title: "Editorial",
    category: "fashion",
    ownerId: OWNER_ID,
    visibility: "private",
    backgroundColor: "#f7f3ec",
    members: [{ userId: OWNER_ID, role: "owner" }],
    items: [],
    tags: [],
    async save() {
      return this;
    },
    toJSON() {
      return {
        _id: this._id,
        title: this.title,
        category: this.category,
        ownerId: this.ownerId,
        visibility: this.visibility,
        backgroundColor: this.backgroundColor,
        members: this.members,
        items: this.items,
        tags: this.tags,
      };
    },
  };

  t.mock.method(Board, "findById", async () => sampleBoard);

  await assert.rejects(
    () => updateBoardForUser(BOARD_ID, OWNER_ID, { backgroundColor: "red" }),
    (err) => err.statusCode === 400,
  );

  const updated = await updateBoardForUser(BOARD_ID, OWNER_ID, {
    backgroundColor: "#E8EDF7",
    items: [
      {
        id: "text-2",
        type: "text",
        text: "Header",
        x: 10,
        y: 10,
        width: 260,
        height: 110,
        rotation: 0,
        z: 1,
        fontSize: 28,
      },
    ],
  });

  assert.equal(updated.backgroundColor, "#e8edf7");
  assert.equal(updated.items[0].fontSize, 28);
});
