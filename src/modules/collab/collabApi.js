import { apiRequest } from "../../shared/api";

export function listUserBoards() {
  return apiRequest("/api/boards");
}

export function getBoardDetails(boardId) {
  return apiRequest(`/api/boards/${encodeURIComponent(boardId)}`);
}

export function getBoardTeam(boardId) {
  return apiRequest(`/api/collab/boards/${encodeURIComponent(boardId)}/team`);
}

export function inviteMember(boardId, payload) {
  return apiRequest(`/api/collab/boards/${encodeURIComponent(boardId)}/invite`, {
    method: "POST",
    body: payload,
  });
}

export function updateMemberRole(boardId, memberId, role) {
  return apiRequest(
    `/api/collab/boards/${encodeURIComponent(boardId)}/members/${encodeURIComponent(memberId)}`,
    {
      method: "PATCH",
      body: { role },
    },
  );
}

export function removeMember(boardId, memberId) {
  return apiRequest(
    `/api/collab/boards/${encodeURIComponent(boardId)}/members/${encodeURIComponent(memberId)}`,
    {
      method: "DELETE",
    },
  );
}

export function listComments(boardId) {
  return apiRequest(`/api/collab/boards/${encodeURIComponent(boardId)}/comments`);
}

export function createComment(boardId, payload) {
  return apiRequest(`/api/collab/boards/${encodeURIComponent(boardId)}/comments`, {
    method: "POST",
    body: payload,
  });
}

export function deleteComment(boardId, commentId) {
  return apiRequest(
    `/api/collab/boards/${encodeURIComponent(boardId)}/comments/${encodeURIComponent(commentId)}`,
    {
      method: "DELETE",
    },
  );
}

export function createShareLink(boardId) {
  return apiRequest(`/api/collab/boards/${encodeURIComponent(boardId)}/share`, {
    method: "POST",
  });
}

export function fetchSharedBoard(token) {
  return apiRequest(`/api/collab/share/${encodeURIComponent(token)}`);
}
