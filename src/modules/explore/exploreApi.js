import { apiRequest } from "../../shared/api";

export function fetchExploreBoards({
  q = "",
  category = "",
  tag = "",
  scope = "all",
  sort = "recent",
} = {}) {
  const params = new URLSearchParams();
  if (q.trim()) {
    params.set("q", q.trim());
  }
  if (category) {
    params.set("category", category);
  }
  if (tag.trim()) {
    params.set("tag", tag.trim().toLowerCase());
  }
  if (scope && scope !== "all") {
    params.set("scope", scope);
  }
  if (sort && sort !== "recent") {
    params.set("sort", sort);
  }
  const queryString = params.toString();
  return apiRequest(`/api/explore${queryString ? `?${queryString}` : ""}`);
}

export function fetchExploreBoard(boardId) {
  return apiRequest(`/api/explore/boards/${boardId}`);
}

export function toggleBoardLike(boardId) {
  return apiRequest(`/api/explore/boards/${boardId}/like`, {
    method: "POST",
  });
}

export function toggleBoardSave(boardId) {
  return apiRequest(`/api/explore/boards/${boardId}/save`, {
    method: "POST",
  });
}

export function toggleCreatorFollow(userId) {
  return apiRequest(`/api/explore/users/${userId}/follow`, {
    method: "POST",
  });
}

export function remixBoard(boardId, payload = {}) {
  return apiRequest(`/api/explore/boards/${boardId}/remix`, {
    method: "POST",
    body: payload,
  });
}
