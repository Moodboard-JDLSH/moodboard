import {
  getPublicBoardDetail,
  listPublicBoards,
  remixPublicBoard,
  toggleFollowCreator,
  toggleLikeBoard,
  toggleSaveBoard,
} from "../services/exploreService.js";

export async function listExploreBoards(req, res) {
  const data = await listPublicBoards(req.validated.query, req.user?._id || null);
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json(data);
}

export async function getExploreBoard(req, res) {
  const board = await getPublicBoardDetail(req.validated.params.id, req.user?._id || null);
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({ board });
}

export async function toggleLike(req, res) {
  const result = await toggleLikeBoard(req.validated.params.id, req.user._id);
  res.status(200).json(result);
}

export async function toggleSave(req, res) {
  const result = await toggleSaveBoard(req.validated.params.id, req.user._id);
  res.status(200).json(result);
}

export async function toggleFollow(req, res) {
  const result = await toggleFollowCreator(req.validated.params.userId, req.user._id);
  res.status(200).json(result);
}

export async function remixBoard(req, res) {
  const board = await remixPublicBoard(
    req.validated.params.id,
    req.user._id,
    req.validated.body,
  );
  res.status(201).json({ board });
}
