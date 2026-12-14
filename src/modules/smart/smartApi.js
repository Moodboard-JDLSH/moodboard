import { apiRequest } from "../../shared/api";

export function fetchSmartStatus() {
  return apiRequest("/api/smart/status");
}

export function fetchSmartBoards() {
  return apiRequest("/api/smart/boards");
}

export function fetchBoardForTheme(boardId) {
  return apiRequest(`/api/smart/boards/${boardId}`);
}

export function generateAiBoard(payload) {
  return apiRequest("/api/smart/generate", {
    method: "POST",
    body: payload,
  });
}
