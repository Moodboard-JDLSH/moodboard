import crypto from "node:crypto";
import { AppError } from "../middleware/errorHandler.js";
import { Board } from "../models/Board.js";
import { Follow } from "../models/Follow.js";
import { Like } from "../models/Like.js";
import { Save } from "../models/Save.js";
import { User } from "../models/User.js";
import { sanitizeText } from "./sanitizeService.js";

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function extractRefId(ref) {
  if (!ref) {
    return "";
  }
  if (typeof ref === "object" && ref._id) {
    return String(ref._id);
  }
  return String(ref);
}

function buildCountMap(rows) {
  const map = new Map();
  for (const row of rows) {
    map.set(String(row._id), row.count);
  }
  return map;
}

function serializePublicBoard(
  board,
  {
    likesCountMap,
    savesCountMap,
    followersCountMap,
    likedSet,
    savedSet,
    followingSet,
  },
) {
  const boardId = String(board._id);
  const owner = board.ownerId && typeof board.ownerId === "object" ? board.ownerId : null;
  const ownerId = extractRefId(board.ownerId);
  const remix =
    board.remixOf && typeof board.remixOf === "object" && board.remixOf.visibility === "public"
      ? {
          _id: String(board.remixOf._id),
          title: board.remixOf.title,
        }
      : null;

  return {
    _id: boardId,
    title: board.title,
    category: board.category,
    backgroundColor: board.backgroundColor || "#f7f3ec",
    tags: board.tags || [],
    items: board.items || [],
    remixOf: remix,
    createdAt: board.createdAt,
    updatedAt: board.updatedAt,
    owner: {
      _id: ownerId,
      name: owner?.name || "Creator",
      avatarUrl: owner?.avatarUrl || "",
      followersCount: followersCountMap.get(ownerId) || 0,
      isFollowing: followingSet.has(ownerId),
    },
    likesCount: likesCountMap.get(boardId) || 0,
    savesCount: savesCountMap.get(boardId) || 0,
    likedByMe: likedSet.has(boardId),
    savedByMe: savedSet.has(boardId),
  };
}

async function hydrateBoards(boards, viewerId) {
  if (boards.length === 0) {
    return [];
  }

  const boardIds = boards.map((board) => board._id);
  const ownerObjectIds = Array.from(
    new Map(
      boards
        .map((board) => board.ownerId?._id || board.ownerId)
        .filter(Boolean)
        .map((id) => [String(id), id]),
    ).values(),
  );
  const ownerIds = ownerObjectIds.map((id) => String(id));

  const [likeCounts, saveCounts, followerCounts, viewerLikes, viewerSaves, viewerFollows] =
    await Promise.all([
      Like.aggregate([
        { $match: { boardId: { $in: boardIds } } },
        { $group: { _id: "$boardId", count: { $sum: 1 } } },
      ]),
      Save.aggregate([
        { $match: { boardId: { $in: boardIds } } },
        { $group: { _id: "$boardId", count: { $sum: 1 } } },
      ]),
      Follow.aggregate([
        { $match: { followingId: { $in: ownerObjectIds } } },
        { $group: { _id: "$followingId", count: { $sum: 1 } } },
      ]),
      viewerId
        ? Like.find({ userId: viewerId, boardId: { $in: boardIds } }).select("boardId").lean()
        : [],
      viewerId
        ? Save.find({ userId: viewerId, boardId: { $in: boardIds } }).select("boardId").lean()
        : [],
      viewerId && ownerIds.length > 0
        ? Follow.find({ followerId: viewerId, followingId: { $in: ownerIds } })
            .select("followingId")
            .lean()
        : [],
    ]);

  const context = {
    likesCountMap: buildCountMap(likeCounts),
    savesCountMap: buildCountMap(saveCounts),
    followersCountMap: buildCountMap(followerCounts),
    likedSet: new Set(viewerLikes.map((entry) => String(entry.boardId))),
    savedSet: new Set(viewerSaves.map((entry) => String(entry.boardId))),
    followingSet: new Set(viewerFollows.map((entry) => String(entry.followingId))),
  };

  return boards.map((board) => serializePublicBoard(board, context));
}

export async function listPublicBoards(query, viewerId) {
  const scope = query.scope || "all";
  const sort = query.sort || "recent";
  const filter = { visibility: "public" };

  if (query.category) {
    filter.category = query.category;
  }

  const cleanTag = sanitizeText(query.tag || "").toLowerCase().slice(0, 40);
  if (cleanTag) {
    filter.tags = cleanTag;
  }

  const cleanSearch = sanitizeText(query.q || "").slice(0, 80);
  if (cleanSearch) {
    const pattern = new RegExp(escapeRegex(cleanSearch), "i");
    filter.$or = [{ title: pattern }, { tags: pattern }];
  }

  if (scope === "saved") {
    if (!viewerId) {
      throw new AppError(401, "Authentication required");
    }
    const savedDocs = await Save.find({ userId: viewerId }).select("boardId").lean();
    const savedIds = savedDocs.map((entry) => entry.boardId);
    if (savedIds.length === 0) {
      return { boards: [], popularTags: [] };
    }
    filter._id = { $in: savedIds };
  } else if (scope === "following") {
    if (!viewerId) {
      throw new AppError(401, "Authentication required");
    }
    const followDocs = await Follow.find({ followerId: viewerId })
      .select("followingId")
      .lean();
    const followingIds = followDocs.map((entry) => entry.followingId);
    if (followingIds.length === 0) {
      return { boards: [], popularTags: [] };
    }
    filter.ownerId = { $in: followingIds };
  }

  const [boards, tagRows] = await Promise.all([
    Board.find(filter)
      .sort({ createdAt: -1 })
      .limit(60)
      .populate("ownerId", "name avatarUrl")
      .populate("remixOf", "title visibility")
      .lean(),
    Board.aggregate([
      { $match: { visibility: "public" } },
      { $unwind: "$tags" },
      { $group: { _id: "$tags", count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
      { $limit: 12 },
    ]),
  ]);

  const hydrated = await hydrateBoards(boards, viewerId);

  if (sort === "popular") {
    hydrated.sort((a, b) => {
      if (b.likesCount !== a.likesCount) {
        return b.likesCount - a.likesCount;
      }
      if (b.savesCount !== a.savesCount) {
        return b.savesCount - a.savesCount;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }

  return {
    boards: hydrated,
    popularTags: tagRows.map((entry) => entry._id).filter(Boolean),
  };
}

export async function getPublicBoardDetail(boardId, viewerId) {
  const board = await Board.findOne({ _id: boardId, visibility: "public" })
    .populate("ownerId", "name avatarUrl")
    .populate("remixOf", "title visibility")
    .lean();

  if (!board) {
    throw new AppError(404, "Public board not found");
  }

  const [hydrated] = await hydrateBoards([board], viewerId);
  return hydrated;
}

export async function toggleLikeBoard(boardId, userId) {
  const board = await Board.findOne({ _id: boardId, visibility: "public" })
    .select("_id")
    .lean();
  if (!board) {
    throw new AppError(404, "Public board not found");
  }

  const existing = await Like.findOne({ userId, boardId });
  let liked = false;

  if (existing) {
    await existing.deleteOne();
  } else {
    try {
      await Like.create({ userId, boardId });
    } catch (err) {
      if (err?.code !== 11000) {
        throw err;
      }
    }
    liked = true;
  }

  const likesCount = await Like.countDocuments({ boardId });
  return { boardId: String(boardId), liked, likesCount };
}

export async function toggleSaveBoard(boardId, userId) {
  const board = await Board.findOne({ _id: boardId, visibility: "public" })
    .select("_id")
    .lean();
  if (!board) {
    throw new AppError(404, "Public board not found");
  }

  const existing = await Save.findOne({ userId, boardId });
  let saved = false;

  if (existing) {
    await existing.deleteOne();
  } else {
    try {
      await Save.create({ userId, boardId });
    } catch (err) {
      if (err?.code !== 11000) {
        throw err;
      }
    }
    saved = true;
  }

  const savesCount = await Save.countDocuments({ boardId });
  return { boardId: String(boardId), saved, savesCount };
}

export async function toggleFollowCreator(targetUserId, followerId) {
  if (String(targetUserId) === String(followerId)) {
    throw new AppError(400, "You cannot follow yourself");
  }

  const targetUser = await User.findById(targetUserId).select("_id").lean();
  if (!targetUser) {
    throw new AppError(404, "Creator not found");
  }

  const existing = await Follow.findOne({
    followerId,
    followingId: targetUserId,
  });
  let following = false;

  if (existing) {
    await existing.deleteOne();
  } else {
    try {
      await Follow.create({ followerId, followingId: targetUserId });
    } catch (err) {
      if (err?.code !== 11000) {
        throw err;
      }
    }
    following = true;
  }

  const followersCount = await Follow.countDocuments({ followingId: targetUserId });
  return { userId: String(targetUserId), following, followersCount };
}

export async function remixPublicBoard(boardId, userId, payload = {}) {
  const source = await Board.findOne({ _id: boardId, visibility: "public" }).lean();
  if (!source) {
    throw new AppError(404, "Public board not found");
  }

  const customTitle = payload.title ? sanitizeText(payload.title) : "";
  const title = (customTitle || `${source.title} (Remix)`).slice(0, 120);
  if (!title) {
    throw new AppError(400, "Board title is required");
  }

  const clonedItems = (source.items || []).map((item, index) => ({
    id: `item-${Date.now()}-${index}-${crypto.randomBytes(3).toString("hex")}`,
    type: item.type,
    src: item.src || "",
    text: item.text || "",
    x: item.x ?? 0,
    y: item.y ?? 0,
    width: item.width ?? 220,
    height: item.height ?? 160,
    rotation: item.rotation ?? 0,
    z: item.z ?? index + 1,
    ...(item.fontSize !== undefined ? { fontSize: item.fontSize } : {}),
    ...(item.type === "image"
      ? {
          flipX: Boolean(item.flipX),
          flipY: Boolean(item.flipY),
          frame: item.frame || "none",
          crop: item.crop || null,
        }
      : {}),
  }));

  const remixed = await Board.create({
    title,
    category: source.category,
    ownerId: userId,
    visibility: payload.visibility || "private",
    backgroundColor: source.backgroundColor || "#f7f3ec",
    members: [{ userId, role: "owner" }],
    tags: source.tags || [],
    items: clonedItems,
    remixOf: source._id,
  });

  const json = remixed.toJSON();
  return {
    ...json,
    myRole: "owner",
  };
}
