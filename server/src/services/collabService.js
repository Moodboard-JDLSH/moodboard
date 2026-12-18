import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { AppError } from "../middleware/errorHandler.js";
import { Board } from "../models/Board.js";
import { Comment } from "../models/Comment.js";
import { User } from "../models/User.js";
import { sanitizeText } from "./sanitizeService.js";
import { emitToBoardRoom } from "../socket/collabSocket.js";

const SHARE_TOKEN_PURPOSE = "board-share";
const SHARE_EXPIRES_IN = "30d";

function extractRefId(ref) {
  if (!ref) {
    return "";
  }
  if (typeof ref === "object" && ref._id) {
    return String(ref._id);
  }
  return String(ref);
}

function resolveBoardRole(board, userId) {
  if (!userId || !board) {
    return null;
  }
  const uid = String(userId);
  if (extractRefId(board.ownerId) === uid) {
    return "owner";
  }
  const member = (board.members || []).find(
    (entry) => extractRefId(entry.userId) === uid,
  );
  return member?.role || null;
}

function canReadBoardSafe(board, userId) {
  return board.visibility === "public" || Boolean(resolveBoardRole(board, userId));
}

function serializeMember(entry, includeEmail) {
  const userObj = entry.userId || {};
  const result = {
    userId: extractRefId(entry.userId),
    name: userObj.name || "User",
    avatarUrl: userObj.avatarUrl || "",
    role: entry.role,
  };
  if (includeEmail && userObj.email) {
    result.email = userObj.email;
  }
  return result;
}

function serializeTeam(board, requesterId) {
  const myRole = resolveBoardRole(board, requesterId);
  const includeEmails = myRole === "owner" || myRole === "editor" || myRole === "viewer";

  const seen = new Set();
  const members = [];

  if (board.ownerId) {
    const ownerId = extractRefId(board.ownerId);
    seen.add(ownerId);
    members.push(
      serializeMember({ userId: board.ownerId, role: "owner" }, includeEmails),
    );
  }

  for (const entry of board.members || []) {
    const uid = extractRefId(entry.userId);
    if (!uid || seen.has(uid)) {
      continue;
    }
    seen.add(uid);
    members.push(serializeMember(entry, includeEmails));
  }

  return {
    boardId: String(board._id),
    title: board.title,
    visibility: board.visibility,
    myRole,
    members,
  };
}

function serializeComment(doc) {
  const author = doc.userId && typeof doc.userId === "object" ? doc.userId : null;
  return {
    _id: String(doc._id),
    boardId: String(doc.boardId),
    itemId: doc.itemId || null,
    text: doc.text,
    createdAt: doc.createdAt,
    author: {
      _id: String(author?._id || doc.userId),
      name: author?.name || "Member",
      avatarUrl: author?.avatarUrl || "",
    },
  };
}

async function loadBoardWithMembers(boardId) {
  const board = await Board.findById(boardId)
    .populate("ownerId", "name email avatarUrl")
    .populate("members.userId", "name email avatarUrl");
  if (!board) {
    throw new AppError(404, "Board not found");
  }
  return board;
}

export async function getBoardTeamForUser(boardId, userId) {
  const board = await loadBoardWithMembers(boardId);
  if (!canReadBoardSafe(board, userId)) {
    throw new AppError(403, "You do not have access to this board");
  }
  return serializeTeam(board, userId);
}

export async function inviteMemberToBoard(boardId, requesterId, { email, role }) {
  const board = await Board.findById(boardId);
  if (!board) {
    throw new AppError(404, "Board not found");
  }

  if (resolveBoardRole(board, requesterId) !== "owner") {
    throw new AppError(403, "Only the board owner can invite collaborators");
  }

  const normalizedEmail = email.trim().toLowerCase();
  const targetUser = await User.findOne({ email: normalizedEmail });
  if (!targetUser) {
    throw new AppError(404, "No account found with that email address");
  }

  if (String(targetUser._id) === String(board.ownerId)) {
    throw new AppError(400, "The board owner is already part of this board");
  }

  const alreadyMember = (board.members || []).some(
    (entry) => String(entry.userId) === String(targetUser._id),
  );
  if (alreadyMember) {
    throw new AppError(409, "That user is already a member of this board");
  }

  board.members.push({ userId: targetUser._id, role });
  await board.save();

  const updated = await loadBoardWithMembers(boardId);
  const team = serializeTeam(updated, requesterId);
  emitToBoardRoom(boardId, "board:team_updated", { boardId: String(boardId) });
  return team;
}

export async function updateMemberRoleOnBoard(
  boardId,
  requesterId,
  memberUserId,
  { role },
) {
  const board = await Board.findById(boardId);
  if (!board) {
    throw new AppError(404, "Board not found");
  }

  if (resolveBoardRole(board, requesterId) !== "owner") {
    throw new AppError(403, "Only the board owner can update member roles");
  }

  if (String(memberUserId) === String(board.ownerId)) {
    throw new AppError(400, "Cannot change the board owner's role");
  }

  const member = (board.members || []).find(
    (entry) => String(entry.userId) === String(memberUserId),
  );
  if (!member) {
    throw new AppError(404, "Member not found on this board");
  }

  member.role = role;
  await board.save();

  const updated = await loadBoardWithMembers(boardId);
  const team = serializeTeam(updated, requesterId);
  emitToBoardRoom(boardId, "board:team_updated", { boardId: String(boardId) });
  return team;
}

export async function removeMemberFromBoard(boardId, requesterId, memberUserId) {
  const board = await Board.findById(boardId);
  if (!board) {
    throw new AppError(404, "Board not found");
  }

  if (String(memberUserId) === String(board.ownerId)) {
    throw new AppError(400, "Cannot remove the board owner");
  }

  const requesterRole = resolveBoardRole(board, requesterId);
  const isSelf = String(requesterId) === String(memberUserId);
  if (requesterRole !== "owner" && !(isSelf && requesterRole)) {
    throw new AppError(403, "Only the board owner can remove collaborators");
  }

  const beforeCount = board.members.length;
  board.members = board.members.filter(
    (entry) => String(entry.userId) !== String(memberUserId),
  );
  if (board.members.length === beforeCount) {
    throw new AppError(404, "Member not found on this board");
  }

  await board.save();

  const updated = await loadBoardWithMembers(boardId);
  const team = serializeTeam(updated, requesterId);
  emitToBoardRoom(boardId, "board:team_updated", { boardId: String(boardId) });
  return team;
}

export async function listBoardCommentsForUser(boardId, userId) {
  const board = await Board.findById(boardId).select("ownerId members visibility").lean();
  if (!board) {
    throw new AppError(404, "Board not found");
  }

  if (!canReadBoardSafe(board, userId)) {
    if (!userId) {
      throw new AppError(401, "Authentication required");
    }
    throw new AppError(403, "You do not have access to this board");
  }

  const comments = await Comment.find({ boardId })
    .sort({ createdAt: -1 })
    .limit(100)
    .populate("userId", "name avatarUrl");

  return comments.map(serializeComment);
}

export async function createCommentOnBoard(boardId, userId, { text, itemId }) {
  const board = await Board.findById(boardId).select("ownerId members visibility items");
  if (!board) {
    throw new AppError(404, "Board not found");
  }

  if (!canReadBoardSafe(board, userId)) {
    throw new AppError(403, "You do not have access to comment on this board");
  }

  const cleanText = sanitizeText(text).slice(0, 1000);
  if (!cleanText) {
    throw new AppError(400, "Comment text cannot be empty");
  }

  let normalizedItemId = null;
  if (itemId) {
    const cleanItemId = sanitizeText(itemId).slice(0, 100);
    const exists = (board.items || []).some((item) => item.id === cleanItemId);
    if (!exists) {
      throw new AppError(400, "Referenced board item was not found");
    }
    normalizedItemId = cleanItemId;
  }

  const comment = await Comment.create({
    boardId,
    itemId: normalizedItemId,
    userId,
    text: cleanText,
  });

  await comment.populate("userId", "name avatarUrl");
  const serialized = serializeComment(comment);
  emitToBoardRoom(boardId, "comment:created", {
    boardId: String(boardId),
    comment: serialized,
  });
  return serialized;
}

export async function deleteCommentOnBoard(boardId, commentId, userId) {
  const board = await Board.findById(boardId).select("ownerId members");
  if (!board) {
    throw new AppError(404, "Board not found");
  }

  const comment = await Comment.findOne({ _id: commentId, boardId });
  if (!comment) {
    throw new AppError(404, "Comment not found");
  }

  const isOwner = resolveBoardRole(board, userId) === "owner";
  const isAuthor = String(comment.userId) === String(userId);
  if (!isOwner && !isAuthor) {
    throw new AppError(403, "You do not have permission to delete this comment");
  }

  await comment.deleteOne();
  emitToBoardRoom(boardId, "comment:deleted", {
    boardId: String(boardId),
    commentId: String(commentId),
  });
  return { ok: true, id: String(commentId) };
}

export async function createShareLinkToken(boardId, userId) {
  const board = await Board.findById(boardId).select("ownerId members");
  if (!board) {
    throw new AppError(404, "Board not found");
  }

  if (resolveBoardRole(board, userId) !== "owner") {
    throw new AppError(403, "Only the board owner can create a share link");
  }

  const token = jwt.sign(
    {
      purpose: SHARE_TOKEN_PURPOSE,
      boardId: String(boardId),
    },
    env.JWT_SECRET,
    { expiresIn: SHARE_EXPIRES_IN },
  );

  return { token, expiresIn: SHARE_EXPIRES_IN };
}

export async function getBoardByShareToken(token) {
  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET);
  } catch {
    throw new AppError(404, "Share link is invalid or expired");
  }

  if (payload?.purpose !== SHARE_TOKEN_PURPOSE || !payload?.boardId) {
    throw new AppError(404, "Share link is invalid or expired");
  }

  const board = await Board.findById(payload.boardId).populate("ownerId", "name avatarUrl");
  if (!board) {
    throw new AppError(404, "Board not found");
  }

  const comments = await Comment.find({ boardId: board._id })
    .sort({ createdAt: -1 })
    .limit(50)
    .populate("userId", "name avatarUrl");

  const sharedItems = (board.items || []).map((rawItem) => {
    const item = typeof rawItem.toJSON === "function" ? rawItem.toJSON() : { ...rawItem };
    if (
      item.type === "image" &&
      typeof item.src === "string" &&
      item.src.startsWith("/uploads/")
    ) {
      const separator = item.src.includes("?") ? "&" : "?";
      return {
        ...item,
        src: `${item.src}${separator}share=${encodeURIComponent(token)}`,
      };
    }
    return item;
  });

  return {
    board: {
      _id: String(board._id),
      title: board.title,
      category: board.category,
      visibility: board.visibility,
      backgroundColor: board.backgroundColor || "#f7f3ec",
      tags: board.tags || [],
      items: sharedItems,
      owner: {
        _id: String(board.ownerId?._id || board.ownerId),
        name: board.ownerId?.name || "Creator",
        avatarUrl: board.ownerId?.avatarUrl || "",
      },
      createdAt: board.createdAt,
      updatedAt: board.updatedAt,
    },
    comments: comments.map(serializeComment),
  };
}
