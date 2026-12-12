import crypto from "node:crypto";
import bcrypt from "bcrypt";
import { connectDb, disconnectDb } from "./config/db.js";
import { env } from "./config/env.js";
import { Board } from "./models/Board.js";
import { Comment } from "./models/Comment.js";
import { Follow } from "./models/Follow.js";
import { Like } from "./models/Like.js";
import { User } from "./models/User.js";

function svgTile(bg, fg, label) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240"><rect width="320" height="240" rx="16" fill="${bg}"/><circle cx="240" cy="70" r="42" fill="${fg}" fill-opacity="0.22"/><rect x="28" y="156" width="160" height="14" rx="7" fill="${fg}" fill-opacity="0.35"/><text x="28" y="204" font-family="Georgia, serif" font-size="22" fill="${fg}">${label}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

async function seed() {
  await connectDb(env.MONGODB_URI);

  await Promise.all([
    Comment.deleteMany({}),
    Like.deleteMany({}),
    Follow.deleteMany({}),
    Board.deleteMany({}),
    User.deleteMany({}),
  ]);

  const rawPassword =
    process.env.SEED_USER_PASSWORD || crypto.randomBytes(16).toString("hex");
  const passwordHash = await bcrypt.hash(rawPassword, 10);

  const [maya, julian, sora] = await User.insertMany([
    {
      name: "Maya Lin",
      email: "maya@moodboard.dev",
      passwordHash,
      avatarUrl: svgTile("#ff6b57", "#171412", "ML"),
    },
    {
      name: "Julian Vance",
      email: "julian@moodboard.dev",
      passwordHash,
      avatarUrl: svgTile("#c9d6ff", "#171412", "JV"),
    },
    {
      name: "Sora Takahashi",
      email: "sora@moodboard.dev",
      passwordHash,
      avatarUrl: svgTile("#d5e3c4", "#171412", "ST"),
    },
  ]);

  const boards = await Board.insertMany([
    {
      title: "Editorial Design System",
      category: "uiux",
      ownerId: maya._id,
      visibility: "public",
      members: [
        { userId: maya._id, role: "owner" },
        { userId: julian._id, role: "editor" },
      ],
      tags: ["typography", "grid", "minimal"],
      items: [
        {
          id: "item-uiux-1",
          type: "text",
          src: "",
          text: "Warm paper canvas paired with high-contrast serif headlines",
          x: 40,
          y: 40,
          width: 280,
          height: 120,
          rotation: 0,
          z: 1,
        },
        {
          id: "item-uiux-2",
          type: "swatch",
          src: "#ff6b57",
          text: "Coral Accent",
          x: 360,
          y: 48,
          width: 160,
          height: 160,
          rotation: -2,
          z: 2,
        },
        {
          id: "item-uiux-3",
          type: "image",
          src: svgTile("#c9d6ff", "#171412", "Grid Study"),
          text: "Modular 12-column rhythm",
          x: 560,
          y: 40,
          width: 260,
          height: 195,
          rotation: 1.5,
          z: 3,
        },
      ],
    },
    {
      title: "Autumn Linen Capsule",
      category: "fashion",
      ownerId: sora._id,
      visibility: "public",
      members: [
        { userId: sora._id, role: "owner" },
        { userId: maya._id, role: "viewer" },
      ],
      tags: ["linen", "tailoring", "autumn"],
      items: [
        {
          id: "item-fashion-1",
          type: "image",
          src: svgTile("#ffcadb", "#171412", "Oversized Coat"),
          text: "Relaxed wool silhouette",
          x: 50,
          y: 60,
          width: 250,
          height: 190,
          rotation: -1,
          z: 1,
        },
        {
          id: "item-fashion-2",
          type: "swatch",
          src: "#d8c8b0",
          text: "Oatmeal Linen",
          x: 340,
          y: 70,
          width: 150,
          height: 150,
          rotation: 2,
          z: 2,
        },
        {
          id: "item-fashion-3",
          type: "note",
          src: "",
          text: "Pair matte horn buttons with raw-edge hems",
          x: 520,
          y: 90,
          width: 220,
          height: 140,
          rotation: 0,
          z: 3,
        },
      ],
    },
    {
      title: "Tabletop Ceramics & Glass",
      category: "styling",
      ownerId: julian._id,
      visibility: "public",
      members: [{ userId: julian._id, role: "owner" }],
      tags: ["ceramics", "props", "still-life"],
      items: [
        {
          id: "item-styling-1",
          type: "image",
          src: svgTile("#e3d1ff", "#171412", "Stoneware"),
          text: "Matte stoneware pitcher",
          x: 60,
          y: 50,
          width: 240,
          height: 180,
          rotation: 0,
          z: 1,
        },
        {
          id: "item-styling-2",
          type: "link",
          src: "https://example.com/studio-props",
          text: "Studio Prop Archive",
          x: 330,
          y: 65,
          width: 240,
          height: 130,
          rotation: -1,
          z: 2,
        },
      ],
    },
    {
      title: "Sunlit Courtyard Living",
      category: "interior",
      ownerId: maya._id,
      visibility: "public",
      members: [{ userId: maya._id, role: "owner" }],
      tags: ["terracotta", "rattan", "courtyard"],
      items: [
        {
          id: "item-interior-1",
          type: "image",
          src: svgTile("#d5e3c4", "#171412", "Rattan Lounge"),
          text: "Woven rattan accent chair",
          x: 45,
          y: 45,
          width: 260,
          height: 195,
          rotation: 0,
          z: 1,
        },
        {
          id: "item-interior-2",
          type: "swatch",
          src: "#e09a7c",
          text: "Terracotta Plaster",
          x: 340,
          y: 55,
          width: 160,
          height: 160,
          rotation: 1,
          z: 2,
        },
      ],
    },
    {
      title: "Slow Mornings 2027",
      category: "vision",
      ownerId: sora._id,
      visibility: "private",
      members: [{ userId: sora._id, role: "owner" }],
      tags: ["rituals", "studio", "calm"],
      items: [
        {
          id: "item-vision-1",
          type: "note",
          src: "",
          text: "Dedicate the first hour of every studio morning to sketching offline.",
          x: 80,
          y: 80,
          width: 260,
          height: 150,
          rotation: -1.5,
          z: 1,
        },
        {
          id: "item-vision-2",
          type: "image",
          src: svgTile("#ffe29a", "#171412", "Morning Light"),
          text: "Quiet workspace goal",
          x: 380,
          y: 70,
          width: 250,
          height: 185,
          rotation: 1,
          z: 2,
        },
      ],
    },
  ]);

  await Comment.insertMany([
    {
      boardId: boards[0]._id,
      itemId: "item-uiux-2",
      userId: julian._id,
      text: "The coral accent pops cleanly against the warm paper background.",
    },
    {
      boardId: boards[1]._id,
      itemId: null,
      userId: maya._id,
      text: "Love the oatmeal linen tone for the outerwear direction.",
    },
  ]);

  await Like.insertMany([
    { userId: julian._id, boardId: boards[0]._id },
    { userId: sora._id, boardId: boards[0]._id },
    { userId: maya._id, boardId: boards[1]._id },
    { userId: maya._id, boardId: boards[2]._id },
  ]);

  await Follow.insertMany([
    { followerId: julian._id, followingId: maya._id },
    { followerId: sora._id, followingId: maya._id },
    { followerId: maya._id, followingId: sora._id },
  ]);

  console.log(
    `Seeded 3 users, ${boards.length} boards, 2 comments, 4 likes, and 3 follows.`,
  );
  await disconnectDb();
}

seed().catch(async (err) => {
  console.error("Seed failed:", err.message);
  await disconnectDb();
  process.exit(1);
});
