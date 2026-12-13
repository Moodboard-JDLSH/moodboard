import {
  createCommentOnBoard,
  createShareLinkToken,
  deleteCommentOnBoard,
  getBoardByShareToken,
  getBoardTeamForUser,
  inviteMemberToBoard,
  listBoardCommentsForUser,
  removeMemberFromBoard,
  updateMemberRoleOnBoard,
} from "../services/collabService.js";

export async function getTeam(req, res) {
  const team = await getBoardTeamForUser(req.validated.params.boardId, req.user._id);
  res.status(200).json({ team });
}

export async function inviteMember(req, res) {
  const team = await inviteMemberToBoard(
    req.validated.params.boardId,
    req.user._id,
    req.validated.body,
  );
  res.status(201).json({ team });
}

export async function updateMemberRole(req, res) {
  const team = await updateMemberRoleOnBoard(
    req.validated.params.boardId,
    req.user._id,
    req.validated.params.memberId,
    req.validated.body,
  );
  res.status(200).json({ team });
}

export async function removeMember(req, res) {
  const team = await removeMemberFromBoard(
    req.validated.params.boardId,
    req.user._id,
    req.validated.params.memberId,
  );
  res.status(200).json({ team });
}

export async function listComments(req, res) {
  const comments = await listBoardCommentsForUser(
    req.validated.params.boardId,
    req.user?._id || null,
  );
  res.status(200).json({ comments });
}

export async function createComment(req, res) {
  const comment = await createCommentOnBoard(
    req.validated.params.boardId,
    req.user._id,
    req.validated.body,
  );
  res.status(201).json({ comment });
}

export async function deleteComment(req, res) {
  const result = await deleteCommentOnBoard(
    req.validated.params.boardId,
    req.validated.params.commentId,
    req.user._id,
  );
  res.status(200).json(result);
}

export async function createShareLink(req, res) {
  const share = await createShareLinkToken(req.validated.params.boardId, req.user._id);
  res.status(200).json(share);
}

export async function getSharedBoard(req, res) {
  const data = await getBoardByShareToken(req.validated.params.token);
  res.status(200).json(data);
}
