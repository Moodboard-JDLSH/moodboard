import { apiRequest } from "../../shared/api";

export function listBoards() {
  return apiRequest("/api/boards");
}

export function getBoard(boardId) {
  return apiRequest(`/api/boards/${encodeURIComponent(boardId)}`);
}

export function createBoard(payload) {
  return apiRequest("/api/boards", {
    method: "POST",
    body: payload,
  });
}

export function updateBoard(boardId, payload) {
  return apiRequest(`/api/boards/${encodeURIComponent(boardId)}`, {
    method: "PATCH",
    body: payload,
  });
}

export function deleteBoard(boardId) {
  return apiRequest(`/api/boards/${encodeURIComponent(boardId)}`, {
    method: "DELETE",
  });
}

export function uploadBoardImage(file, boardId) {
  const formData = new FormData();
  formData.append("image", file);
  if (boardId) {
    formData.append("boardId", boardId);
  }
  return apiRequest("/api/uploads", {
    method: "POST",
    body: formData,
  });
}

export function fetchLinkPreview(url) {
  return apiRequest("/api/link-preview", {
    method: "POST",
    body: { url },
  });
}
