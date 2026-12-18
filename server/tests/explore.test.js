import assert from "node:assert/strict";
import test from "node:test";

process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/moodboard_test";
process.env.JWT_SECRET = "test-suite-jwt-secret-minimum-32-chars";

const { getPublicBoardDetail, listPublicBoards } = await import(
  "../src/services/exploreService.js"
);
const { listExploreBoards, getExploreBoard } = await import(
  "../src/controllers/exploreController.js"
);
const { Board } = await import("../src/models/Board.js");
const { Follow } = await import("../src/models/Follow.js");
const { Like } = await import("../src/models/Like.js");
const { Save } = await import("../src/models/Save.js");

const OWNER_ID = "65f000000000000000000911";
const BOARD_ID = "65f000000000000000000912";

test("Explore immediately reflects Public -> Private -> Public visibility changes and sets no-store header", async (t) => {
  const dbBoard = {
    _id: BOARD_ID,
    title: "Toggle Board",
    category: "vision",
    ownerId: { _id: OWNER_ID, name: "Owner", avatarUrl: "" },
    visibility: "public",
    backgroundColor: "#f7f3ec",
    tags: ["vision"],
    items: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  t.mock.method(Board, "find", (filter) => ({
    sort() {
      return this;
    },
    limit() {
      return this;
    },
    populate() {
      return this;
    },
    async lean() {
      return filter.visibility === dbBoard.visibility ? [dbBoard] : [];
    },
  }));
  t.mock.method(Board, "findOne", (filter) => ({
    populate() {
      return this;
    },
    async lean() {
      return filter._id === dbBoard._id && filter.visibility === dbBoard.visibility
        ? dbBoard
        : null;
    },
  }));
  t.mock.method(Board, "aggregate", async () => []);
  t.mock.method(Like, "aggregate", async () => []);
  t.mock.method(Save, "aggregate", async () => []);
  t.mock.method(Follow, "aggregate", async () => []);

  const pubList = await listPublicBoards({}, null);
  assert.equal(pubList.boards.length, 1);
  assert.equal(pubList.boards[0]._id, BOARD_ID);

  const pubDetail = await getPublicBoardDetail(BOARD_ID, null);
  assert.equal(pubDetail._id, BOARD_ID);

  dbBoard.visibility = "private";

  const privList = await listPublicBoards({}, null);
  assert.equal(privList.boards.length, 0);

  await assert.rejects(
    () => getPublicBoardDetail(BOARD_ID, null),
    (err) => err.statusCode === 404,
  );

  dbBoard.visibility = "public";
  const headersList = {};
  await listExploreBoards(
    { validated: { query: {} }, user: null },
    {
      setHeader(k, v) {
        headersList[k.toLowerCase()] = v;
      },
      status() {
        return this;
      },
      json() {},
    },
  );
  assert.equal(headersList["cache-control"], "no-store");

  const headersDetail = {};
  await getExploreBoard(
    { validated: { params: { id: BOARD_ID } }, user: null },
    {
      setHeader(k, v) {
        headersDetail[k.toLowerCase()] = v;
      },
      status() {
        return this;
      },
      json() {},
    },
  );
  assert.equal(headersDetail["cache-control"], "no-store");
});
