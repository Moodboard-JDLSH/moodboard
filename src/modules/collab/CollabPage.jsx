import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../shared/AuthContext";
import { useBoardCollab } from "../../shared/collabSocket";
import {
  createComment,
  createShareLink,
  deleteComment,
  getBoardDetails,
  getBoardTeam,
  inviteMember,
  listComments,
  listUserBoards,
  removeMember,
  updateMemberRole,
} from "./collabApi";

function getInitials(name) {
  if (!name) {
    return "U";
  }
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() || "").join("") || "U";
}

function formatDateTime(value) {
  if (!value) {
    return "Just now";
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return "Recently";
  }
  return parsed.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function summarizeItem(item) {
  const label = item.text || item.src || item.id;
  return `[${item.type}] ${label}`.slice(0, 60);
}

export default function CollabPage() {
  const { boardId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [boards, setBoards] = useState([]);
  const [boardsLoading, setBoardsLoading] = useState(true);
  const [boardsError, setBoardsError] = useState("");

  const [selectedBoardId, setSelectedBoardId] = useState(boardId || "");
  const [boardInfo, setBoardInfo] = useState(null);
  const [team, setTeam] = useState(null);
  const [comments, setComments] = useState([]);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState("");

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("editor");
  const [inviting, setInviting] = useState(false);
  const [teamMessage, setTeamMessage] = useState("");
  const [teamError, setTeamError] = useState("");
  const [updatingMemberId, setUpdatingMemberId] = useState("");

  const [shareUrl, setShareUrl] = useState("");
  const [sharing, setSharing] = useState(false);
  const [copied, setCopied] = useState(false);

  const [commentText, setCommentText] = useState("");
  const [commentItemId, setCommentItemId] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [commentError, setCommentError] = useState("");
  const [deletingCommentId, setDeletingCommentId] = useState("");

  useEffect(() => {
    if (boardId) {
      setSelectedBoardId(boardId);
    }
  }, [boardId]);

  const loadBoards = useCallback(async () => {
    setBoardsLoading(true);
    setBoardsError("");
    try {
      const data = await listUserBoards();
      const list = data.boards || [];
      setBoards(list);
      if (!boardId && list.length > 0) {
        setSelectedBoardId((prev) => prev || list[0]._id);
      }
    } catch (err) {
      setBoardsError(err.message || "Unable to load your boards");
    } finally {
      setBoardsLoading(false);
    }
  }, [boardId]);

  useEffect(() => {
    loadBoards();
  }, [loadBoards]);

  const loadWorkspace = useCallback(async (targetId) => {
    if (!targetId) {
      setBoardInfo(null);
      setTeam(null);
      setComments([]);
      return;
    }
    setWorkspaceLoading(true);
    setWorkspaceError("");
    setShareUrl("");
    setCopied(false);
    try {
      const [boardRes, teamRes, commentsRes] = await Promise.all([
        getBoardDetails(targetId),
        getBoardTeam(targetId),
        listComments(targetId),
      ]);
      setBoardInfo(boardRes.board);
      setTeam(teamRes.team);
      setComments(commentsRes.comments || []);
    } catch (err) {
      setWorkspaceError(err.message || "Unable to load collaboration details");
    } finally {
      setWorkspaceLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedBoardId) {
      loadWorkspace(selectedBoardId);
    }
  }, [loadWorkspace, selectedBoardId]);

  const handleCommentCreated = useCallback((incoming) => {
    setComments((prev) => {
      if (prev.some((entry) => entry._id === incoming._id)) {
        return prev;
      }
      return [incoming, ...prev];
    });
  }, []);

  const handleCommentDeleted = useCallback((deletedId) => {
    setComments((prev) => prev.filter((entry) => entry._id !== deletedId));
  }, []);

  const handleTeamUpdated = useCallback(async () => {
    if (!selectedBoardId) {
      return;
    }
    try {
      const teamRes = await getBoardTeam(selectedBoardId);
      setTeam(teamRes.team);
    } catch (err) {
      setWorkspaceError(err.message || "Your board access changed");
    }
  }, [selectedBoardId]);

  const { connected, presence, collabError } = useBoardCollab({
    boardId: selectedBoardId,
    enabled: Boolean(selectedBoardId && team),
    onCommentCreated: handleCommentCreated,
    onCommentDeleted: handleCommentDeleted,
    onTeamUpdated: handleTeamUpdated,
  });

  const onlineUserIds = useMemo(
    () => new Set(presence.map((entry) => entry.userId)),
    [presence],
  );

  const itemLabelById = useMemo(() => {
    const map = new Map();
    for (const item of boardInfo?.items || []) {
      map.set(item.id, summarizeItem(item));
    }
    return map;
  }, [boardInfo]);

  const isOwner = team?.myRole === "owner";

  async function handleInvite(event) {
    event.preventDefault();
    setTeamError("");
    setTeamMessage("");

    const trimmed = inviteEmail.trim();
    if (!trimmed) {
      setTeamError("Enter the collaborator's email address.");
      return;
    }

    setInviting(true);
    try {
      const data = await inviteMember(selectedBoardId, {
        email: trimmed,
        role: inviteRole,
      });
      setTeam(data.team);
      setInviteEmail("");
      setTeamMessage(`Invited ${trimmed} as ${inviteRole}.`);
    } catch (err) {
      setTeamError(err.message || "Unable to send invite");
    } finally {
      setInviting(false);
    }
  }

  async function handleRoleChange(memberId, nextRole) {
    setTeamError("");
    setTeamMessage("");
    setUpdatingMemberId(memberId);
    try {
      const data = await updateMemberRole(selectedBoardId, memberId, nextRole);
      setTeam(data.team);
      setTeamMessage("Member role updated.");
    } catch (err) {
      setTeamError(err.message || "Unable to update member role");
    } finally {
      setUpdatingMemberId("");
    }
  }

  async function handleRemoveMember(memberId, isSelf) {
    setTeamError("");
    setTeamMessage("");
    setUpdatingMemberId(memberId);
    try {
      const data = await removeMember(selectedBoardId, memberId);
      if (isSelf) {
        await loadBoards();
        navigate("/team");
        return;
      }
      setTeam(data.team);
      setTeamMessage("Member removed from board.");
    } catch (err) {
      setTeamError(err.message || "Unable to remove member");
    } finally {
      setUpdatingMemberId("");
    }
  }

  async function handleGenerateShareLink() {
    setSharing(true);
    setTeamError("");
    setCopied(false);
    try {
      const data = await createShareLink(selectedBoardId);
      setShareUrl(`${window.location.origin}/share/${data.token}`);
    } catch (err) {
      setTeamError(err.message || "Unable to create share link");
    } finally {
      setSharing(false);
    }
  }

  async function handleCopyShareLink() {
    if (!shareUrl) {
      return;
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
    } catch {
      setTeamError("Could not copy automatically. Please copy the link manually.");
    }
  }

  async function handlePostComment(event) {
    event.preventDefault();
    setCommentError("");
    const trimmed = commentText.trim();
    if (!trimmed) {
      setCommentError("Write a comment before posting.");
      return;
    }

    setPostingComment(true);
    try {
      const data = await createComment(selectedBoardId, {
        text: trimmed,
        itemId: commentItemId || null,
      });
      handleCommentCreated(data.comment);
      setCommentText("");
      setCommentItemId("");
    } catch (err) {
      setCommentError(err.message || "Unable to post comment");
    } finally {
      setPostingComment(false);
    }
  }

  async function handleDeleteComment(commentId) {
    setCommentError("");
    setDeletingCommentId(commentId);
    try {
      await deleteComment(selectedBoardId, commentId);
      handleCommentDeleted(commentId);
    } catch (err) {
      setCommentError(err.message || "Unable to delete comment");
    } finally {
      setDeletingCommentId("");
    }
  }

  if (boardsLoading) {
    return (
      <section className="py-5 text-center" role="status" aria-live="polite">
        <div className="spinner-border text-dark" aria-hidden="true" />
        <p className="mt-3 mb-0">Loading team workspace...</p>
      </section>
    );
  }

  if (boardsError) {
    return (
      <section className="py-4">
        <div className="alert alert-danger d-flex align-items-center justify-content-between">
          <span>{boardsError}</span>
          <button
            type="button"
            className="btn btn-sm btn-outline-dark rounded-pill"
            onClick={loadBoards}
          >
            Retry
          </button>
        </div>
      </section>
    );
  }

  if (boards.length === 0 && !boardId) {
    return (
      <section className="py-5 text-center">
        <div className="surface-card p-5 mx-auto" style={{ maxWidth: "520px" }}>
          <h1 className="h2 mb-2">Team collaboration</h1>
          <p className="text-body-secondary mb-4">
            Create your first moodboard to invite collaborators, manage roles, and share
            live feedback.
          </p>
          <Link to="/boards" className="btn btn-accent px-4">
            Go to boards
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="py-3">
      <div className="surface-card p-4 mb-4">
        <div className="row g-3 align-items-end">
          <div className="col-12 col-md-5">
            <h1 className="h2 mb-1">Team &amp; live comments</h1>
            <p className="text-body-secondary mb-0">
              Invite teammates by email, manage access roles, and collaborate in real
              time.
            </p>
          </div>
          <div className="col-12 col-md-4">
            <label htmlFor="collab-board-select" className="form-label fw-semibold small">
              Selected board
            </label>
            <select
              id="collab-board-select"
              className="form-select"
              value={selectedBoardId}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedBoardId(nextId);
                navigate(`/team/${nextId}`);
              }}
            >
              {boards.map((entry) => (
                <option key={entry._id} value={entry._id}>
                  {entry.title} ({entry.myRole || "member"})
                </option>
              ))}
              {selectedBoardId && !boards.some((b) => b._id === selectedBoardId) && (
                <option value={selectedBoardId}>
                  {boardInfo?.title || "Shared board"}
                </option>
              )}
            </select>
          </div>
          <div className="col-12 col-md-3 d-flex flex-wrap gap-2 justify-content-md-end">
            {selectedBoardId && (
              <Link to={`/editor/${selectedBoardId}`} className="btn btn-accent px-3">
                Open live canvas
              </Link>
            )}
          </div>
        </div>

        <div className="d-flex flex-wrap align-items-center gap-2 mt-3 pt-3 border-top">
          <span
            className={`badge ${connected ? "text-bg-success" : "text-bg-secondary"}`}
            role="status"
          >
            {connected ? "Live socket connected" : "Connecting live socket..."}
          </span>
          {presence.length > 0 && (
            <div
              className="d-flex flex-wrap align-items-center gap-2"
              aria-label="Online users"
            >
              <span className="small text-body-secondary">Online now:</span>
              {presence.map((entry) => (
                <span
                  key={entry.userId}
                  className="badge text-bg-light border d-inline-flex align-items-center gap-1"
                >
                  <span
                    style={{
                      width: "8px",
                      height: "8px",
                      borderRadius: "50%",
                      backgroundColor: entry.color || "var(--accent)",
                    }}
                  />
                  <span>
                    {entry.name} ({entry.role})
                  </span>
                </span>
              ))}
            </div>
          )}
        </div>
        {collabError && (
          <div className="alert alert-warning py-2 mt-3 mb-0" role="alert">
            {collabError}
          </div>
        )}
      </div>

      {workspaceError ? (
        <div className="alert alert-danger d-flex align-items-center justify-content-between">
          <span>{workspaceError}</span>
          <button
            type="button"
            className="btn btn-sm btn-outline-dark rounded-pill"
            onClick={() => loadWorkspace(selectedBoardId)}
          >
            Retry
          </button>
        </div>
      ) : workspaceLoading || !team ? (
        <div className="py-5 text-center" role="status" aria-live="polite">
          <div className="spinner-border text-dark" aria-hidden="true" />
          <p className="mt-3 mb-0">Loading board collaborators...</p>
        </div>
      ) : (
        <div className="row g-4">
          <div className="col-12 col-lg-6 d-grid gap-4 align-content-start">
            <div className="surface-card p-4">
              <div className="d-flex align-items-center justify-content-between gap-2 mb-3">
                <h2 className="h4 mb-0">Board members</h2>
                <span className="badge text-bg-light border text-capitalize">
                  Your role: {team.myRole || "viewer"}
                </span>
              </div>

              {teamError && (
                <div className="alert alert-danger py-2" role="alert">
                  {teamError}
                </div>
              )}
              {teamMessage && (
                <div className="alert alert-success py-2" role="status">
                  {teamMessage}
                </div>
              )}

              <ul className="list-group list-group-flush mb-4">
                {(team.members || []).map((member) => {
                  const isSelf = user && String(user._id) === String(member.userId);
                  const isMemberOwner = member.role === "owner";
                  const isOnline = onlineUserIds.has(member.userId);
                  const busy = updatingMemberId === member.userId;

                  return (
                    <li
                      key={member.userId}
                      className="list-group-item px-0 py-3 d-flex flex-wrap align-items-center justify-content-between gap-2"
                    >
                      <div className="d-flex align-items-center gap-2 min-w-0">
                        {member.avatarUrl ? (
                          <img src={member.avatarUrl} alt="" className="avatar-badge" />
                        ) : (
                          <span className="avatar-badge" aria-hidden="true">
                            {getInitials(member.name)}
                          </span>
                        )}
                        <div className="min-w-0">
                          <div className="fw-semibold text-truncate d-flex align-items-center gap-2">
                            <span>
                              {member.name}
                              {isSelf ? " (you)" : ""}
                            </span>
                            {isOnline && (
                              <span
                                className="badge text-bg-success"
                                style={{ fontSize: "0.68rem" }}
                              >
                                Online
                              </span>
                            )}
                          </div>
                          {member.email && (
                            <div className="small text-body-secondary text-truncate">
                              {member.email}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="d-flex align-items-center gap-2">
                        {isOwner && !isMemberOwner ? (
                          <>
                            <select
                              aria-label={`Role for ${member.name}`}
                              className="form-select form-select-sm"
                              style={{ width: "110px" }}
                              value={member.role}
                              disabled={busy}
                              onChange={(e) =>
                                handleRoleChange(member.userId, e.target.value)
                              }
                            >
                              <option value="editor">Editor</option>
                              <option value="viewer">Viewer</option>
                            </select>
                            <button
                              type="button"
                              className="btn btn-outline-danger btn-sm rounded-pill"
                              disabled={busy}
                              onClick={() => handleRemoveMember(member.userId, false)}
                            >
                              Remove
                            </button>
                          </>
                        ) : (
                          <>
                            <span className="badge text-bg-light border text-capitalize">
                              {member.role}
                            </span>
                            {isSelf && !isMemberOwner && (
                              <button
                                type="button"
                                className="btn btn-outline-danger btn-sm rounded-pill"
                                disabled={busy}
                                onClick={() => handleRemoveMember(member.userId, true)}
                              >
                                Leave
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>

              {isOwner ? (
                <form onSubmit={handleInvite} className="pt-3 border-top" noValidate>
                  <h3 className="h5 mb-2">Invite by email</h3>
                  <div className="row g-2 align-items-end">
                    <div className="col-12 col-sm-6">
                      <label
                        htmlFor="invite-email"
                        className="form-label small fw-semibold"
                      >
                        User email
                      </label>
                      <input
                        id="invite-email"
                        type="email"
                        className="form-control form-control-sm"
                        placeholder="teammate@example.com"
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        disabled={inviting}
                        required
                      />
                    </div>
                    <div className="col-6 col-sm-3">
                      <label
                        htmlFor="invite-role"
                        className="form-label small fw-semibold"
                      >
                        Role
                      </label>
                      <select
                        id="invite-role"
                        className="form-select form-select-sm"
                        value={inviteRole}
                        onChange={(e) => setInviteRole(e.target.value)}
                        disabled={inviting}
                      >
                        <option value="editor">Editor</option>
                        <option value="viewer">Viewer</option>
                      </select>
                    </div>
                    <div className="col-6 col-sm-3 d-grid">
                      <button
                        type="submit"
                        className="btn btn-accent btn-sm"
                        disabled={inviting}
                      >
                        {inviting ? "Inviting..." : "Invite"}
                      </button>
                    </div>
                  </div>
                </form>
              ) : (
                <p className="small text-body-secondary mb-0 pt-3 border-top">
                  Only the board owner can invite members or change roles.
                </p>
              )}
            </div>

            <div className="surface-card p-4">
              <h2 className="h4 mb-2">Share link</h2>
              <p className="small text-body-secondary mb-3">
                Generate a read-only share link anyone can open to view this board and its
                comments.
              </p>

              {isOwner ? (
                <>
                  <div className="d-flex flex-wrap gap-2 mb-3">
                    <button
                      type="button"
                      className="btn btn-accent btn-sm px-3"
                      onClick={handleGenerateShareLink}
                      disabled={sharing}
                    >
                      {sharing ? "Creating link..." : "Create share link"}
                    </button>
                    {shareUrl && (
                      <>
                        <button
                          type="button"
                          className="btn btn-outline-dark btn-sm rounded-pill px-3"
                          onClick={handleCopyShareLink}
                        >
                          {copied ? "Copied!" : "Copy link"}
                        </button>
                        <a
                          href={shareUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-outline-dark btn-sm rounded-pill px-3"
                        >
                          Open link
                        </a>
                      </>
                    )}
                  </div>
                  {shareUrl && (
                    <input
                      type="text"
                      readOnly
                      aria-label="Generated share link"
                      className="form-control form-control-sm"
                      value={shareUrl}
                      onFocus={(e) => e.target.select()}
                    />
                  )}
                </>
              ) : (
                <p className="small text-body-secondary mb-0">
                  Ask the board owner to generate a share link for external viewers.
                </p>
              )}
            </div>
          </div>

          <div className="col-12 col-lg-6">
            <div className="surface-card p-4 h-100 d-flex flex-column">
              <h2 className="h4 mb-3">Comments ({comments.length})</h2>

              {commentError && (
                <div className="alert alert-danger py-2" role="alert">
                  {commentError}
                </div>
              )}

              <form onSubmit={handlePostComment} className="mb-4" noValidate>
                <div className="mb-2">
                  <label
                    htmlFor="comment-item-target"
                    className="form-label small fw-semibold"
                  >
                    Attach to item (optional)
                  </label>
                  <select
                    id="comment-item-target"
                    className="form-select form-select-sm"
                    value={commentItemId}
                    onChange={(e) => setCommentItemId(e.target.value)}
                    disabled={postingComment}
                  >
                    <option value="">Whole board</option>
                    {(boardInfo?.items || []).map((item) => (
                      <option key={item.id} value={item.id}>
                        {summarizeItem(item)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="mb-2">
                  <label htmlFor="comment-text" className="form-label small fw-semibold">
                    Comment
                  </label>
                  <textarea
                    id="comment-text"
                    rows={3}
                    className="form-control"
                    placeholder="Share feedback with your team..."
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    maxLength={1000}
                    disabled={postingComment}
                    required
                  />
                </div>
                <button
                  type="submit"
                  className="btn btn-accent btn-sm px-3"
                  disabled={postingComment}
                >
                  {postingComment ? "Posting..." : "Post comment"}
                </button>
              </form>

              {comments.length === 0 ? (
                <div
                  className="p-4 text-center rounded-3"
                  style={{ background: "var(--paper)" }}
                >
                  <p className="fw-semibold mb-1">No comments yet</p>
                  <p className="small text-body-secondary mb-0">
                    Start the conversation with feedback on the board or a specific piece.
                  </p>
                </div>
              ) : (
                <ul
                  className="list-group list-group-flush overflow-auto"
                  style={{ maxHeight: "480px" }}
                >
                  {comments.map((comment) => {
                    const canDelete =
                      isOwner ||
                      (user && String(user._id) === String(comment.author?._id));
                    const targetLabel = comment.itemId
                      ? itemLabelById.get(comment.itemId) || comment.itemId
                      : null;

                    return (
                      <li key={comment._id} className="list-group-item px-0 py-3">
                        <div className="d-flex align-items-start justify-content-between gap-2">
                          <div className="d-flex align-items-center gap-2">
                            {comment.author?.avatarUrl ? (
                              <img
                                src={comment.author.avatarUrl}
                                alt=""
                                className="avatar-badge"
                              />
                            ) : (
                              <span className="avatar-badge" aria-hidden="true">
                                {getInitials(comment.author?.name)}
                              </span>
                            )}
                            <div>
                              <div className="fw-semibold small">
                                {comment.author?.name || "Member"}
                              </div>
                              <div className="small text-body-secondary">
                                {formatDateTime(comment.createdAt)}
                              </div>
                            </div>
                          </div>

                          {canDelete && (
                            <button
                              type="button"
                              className="btn btn-outline-danger btn-sm rounded-pill"
                              disabled={deletingCommentId === comment._id}
                              onClick={() => handleDeleteComment(comment._id)}
                            >
                              {deletingCommentId === comment._id
                                ? "Deleting..."
                                : "Delete"}
                            </button>
                          )}
                        </div>

                        {targetLabel && (
                          <div className="mt-2">
                            <span className="badge text-bg-light border">
                              On {targetLabel}
                            </span>
                          </div>
                        )}
                        <p className="mt-2 mb-0 text-break">{comment.text}</p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
