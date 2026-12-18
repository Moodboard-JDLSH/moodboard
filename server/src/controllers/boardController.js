import {
  createBoardForUser,
  deleteBoardForUser,
  getBoardById,
  listUserBoards,
  updateBoardForUser,
} from "../services/boardService.js";

export async function listBoards(req, res) {
  const boards = await listUserBoards(req.user._id);
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({ boards });
}

export async function getBoard(req, res) {
  const board = await getBoardById(req.validated.params.id, req.user?._id || null);
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({ board });
}

export async function createBoard(req, res) {
  const board = await createBoardForUser(req.user._id, req.validated.body);
  res.status(201).json({ board });
}

export async function updateBoard(req, res) {
  const board = await updateBoardForUser(
    req.validated.params.id,
    req.user._id,
    req.validated.body,
  );
  res.status(200).json({ board });
}

export async function deleteBoard(req, res) {
  const result = await deleteBoardForUser(req.validated.params.id, req.user._id);
  res.status(200).json(result);
}
