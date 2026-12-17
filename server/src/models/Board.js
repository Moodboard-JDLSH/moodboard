import mongoose from "mongoose";

const cropSchema = new mongoose.Schema(
  {
    x: { type: Number, min: 0, max: 0.95, required: true },
    y: { type: Number, min: 0, max: 0.95, required: true },
    width: { type: Number, min: 0.05, max: 1, required: true },
    height: { type: Number, min: 0.05, max: 1, required: true },
  },
  { _id: false },
);

const boardItemSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    type: {
      type: String,
      enum: ["image", "link", "note", "swatch", "text", "emoji"],
      required: true,
    },
    src: { type: String, default: "" },
    text: { type: String, default: "" },
    x: { type: Number, default: 0 },
    y: { type: Number, default: 0 },
    width: { type: Number, default: 220 },
    height: { type: Number, default: 160 },
    rotation: { type: Number, default: 0 },
    z: { type: Number, default: 0 },
    fontSize: { type: Number, min: 8, max: 200 },
    flipX: { type: Boolean, default: false },
    flipY: { type: Boolean, default: false },
    frame: {
      type: String,
      enum: ["none", "circle", "rounded", "heart", "star"],
      default: "none",
    },
    crop: { type: cropSchema, default: null },
  },
  { _id: false },
);

const boardMemberSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    role: {
      type: String,
      enum: ["owner", "editor", "viewer"],
      required: true,
    },
  },
  { _id: false },
);

const boardSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 120,
    },
    category: {
      type: String,
      enum: ["uiux", "fashion", "styling", "interior", "vision"],
      required: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    visibility: {
      type: String,
      enum: ["private", "public"],
      default: "private",
    },
    backgroundColor: {
      type: String,
      default: "#f7f3ec",
      trim: true,
      lowercase: true,
      maxlength: 20,
    },
    members: {
      type: [boardMemberSchema],
      default: [],
    },
    items: {
      type: [boardItemSchema],
      default: [],
    },
    tags: {
      type: [{ type: String, trim: true, lowercase: true, maxlength: 40 }],
      default: [],
    },
    remixOf: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Board",
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  },
);

boardSchema.index({ ownerId: 1, updatedAt: -1 });
boardSchema.index({ "members.userId": 1, updatedAt: -1 });
boardSchema.index({ visibility: 1, category: 1, createdAt: -1 });
boardSchema.index({ visibility: 1, tags: 1 });
boardSchema.index({ title: "text", tags: "text" });

export const Board = mongoose.model("Board", boardSchema);
