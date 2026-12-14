import mongoose from "mongoose";

const saveSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    boardId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Board",
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  },
);

saveSchema.index({ userId: 1, boardId: 1 }, { unique: true });
saveSchema.index({ userId: 1, createdAt: -1 });
saveSchema.index({ boardId: 1 });

export const Save = mongoose.model("Save", saveSchema);
