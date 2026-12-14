import {
  fetchAuthorizedBoardImage,
  generateAiBoard,
  getBoardThemeSource,
  getSmartStatus,
  listAccessibleBoardsForTheme,
} from "../services/smartService.js";

export async function getStatus(_req, res) {
  const status = getSmartStatus();
  res.status(200).json(status);
}

export async function listBoards(req, res) {
  const boards = await listAccessibleBoardsForTheme(req.user._id);
  res.status(200).json({ boards });
}

export async function getBoardForTheme(req, res) {
  const board = await getBoardThemeSource(req.validated.params.id, req.user._id);
  res.status(200).json({ board });
}

export async function proxyBoardImage(req, res) {
  const result = await fetchAuthorizedBoardImage(
    req.validated.params.id,
    req.validated.query.itemId,
    req.user._id,
  );
  res.setHeader("Content-Type", result.contentType);
  res.setHeader("Cache-Control", "private, max-age=300");
  res.status(200).send(result.buffer);
}

export async function generateBoard(req, res) {
  const result = await generateAiBoard(req.user._id, req.validated.body);
  res.status(result.available ? 201 : 200).json(result);
}
