import { useEffect, useState } from "react";
import ReadOnlyBoardCanvas from "./ReadOnlyBoardCanvas";

const CATEGORY_LABELS = {
  uiux: "UI/UX",
  fashion: "Fashion",
  styling: "Styling",
  interior: "Interior",
  vision: "Vision board",
};

function getInitials(name) {
  if (!name) {
    return "C";
  }
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("") || "C"
  );
}

function formatDate(value) {
  if (!value) {
    return "Recently";
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return "Recently";
  }
  return parsed.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function BoardPreviewModal({
  board,
  currentUserId,
  activeTag = "",
  busyAction,
  onClose,
  onSelectTag,
  onLike,
  onSave,
  onFollow,
  onRemix,
}) {
  const [remixTitle, setRemixTitle] = useState("");
  const [remixVisibility, setRemixVisibility] = useState("private");
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    if (board) {
      setRemixTitle(`${board.title} (Remix)`.slice(0, 120));
      setRemixVisibility("private");
      setAvatarFailed(false);
    }
  }, [board]);

  useEffect(() => {
    if (!board) {
      return undefined;
    }
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [board, onClose]);

  if (!board) {
    return null;
  }

  const isOwner = Boolean(currentUserId && board.owner?._id === currentUserId);

  function handleRemixSubmit(event) {
    event.preventDefault();
    onRemix(board._id, {
      title: remixTitle.trim() || `${board.title} (Remix)`,
      visibility: remixVisibility,
    });
  }

  return (
    <div
      className="explore-modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="explore-modal-dialog p-3 p-md-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="explore-modal-title"
      >
        <div className="d-flex flex-wrap align-items-start justify-content-between gap-3 mb-3">
          <div className="min-w-0">
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              <span className="badge text-bg-light border">
                {CATEGORY_LABELS[board.category] || board.category}
              </span>
              {board.remixOf && (
                <span className="badge text-bg-light border">
                  Remixed from {board.remixOf.title}
                </span>
              )}
              <span className="small text-body-secondary">
                Updated {formatDate(board.updatedAt)}
              </span>
            </div>
            <h2 id="explore-modal-title" className="h3 mb-2 text-break">
              {board.title}
            </h2>

            <div className="d-flex flex-wrap align-items-center gap-2">
              {board.owner?.avatarUrl && !avatarFailed ? (
                <img
                  src={board.owner.avatarUrl}
                  alt=""
                  className="avatar-badge"
                  onError={() => setAvatarFailed(true)}
                />
              ) : (
                <span className="avatar-badge" aria-hidden="true">
                  {getInitials(board.owner?.name)}
                </span>
              )}
              <span className="small fw-semibold">{board.owner?.name || "Creator"}</span>
              <span className="small text-body-secondary">
                · {board.owner?.followersCount || 0}{" "}
                {board.owner?.followersCount === 1 ? "follower" : "followers"}
              </span>
              {!isOwner && board.owner?._id && (
                <button
                  type="button"
                  className={`btn btn-sm rounded-pill px-3 ${
                    board.owner.isFollowing ? "btn-dark" : "btn-outline-dark"
                  }`}
                  onClick={() => onFollow(board.owner._id)}
                  disabled={busyAction === `follow:${board.owner._id}`}
                  aria-pressed={board.owner.isFollowing}
                >
                  {board.owner.isFollowing ? "Following" : "Follow"}
                </button>
              )}
            </div>
          </div>

          <div className="d-flex flex-wrap align-items-center gap-2">
            <button
              type="button"
              className="btn btn-accent btn-sm px-3"
              onClick={() =>
                onRemix(board._id, {
                  title: remixTitle.trim() || `${board.title} (Remix)`,
                  visibility: remixVisibility,
                })
              }
              disabled={busyAction === `remix:${board._id}`}
            >
              {busyAction === `remix:${board._id}` ? "Remixing..." : "Remix"}
            </button>
            <button
              type="button"
              className="btn btn-outline-dark btn-sm rounded-pill px-3"
              onClick={onClose}
              aria-label="Close preview"
            >
              Close
            </button>
          </div>
        </div>

        {(board.tags || []).length > 0 && (
          <div className="d-flex flex-wrap align-items-center gap-1 mb-3">
            {board.tags.map((tag) => {
              const isActive = activeTag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  className={`explore-tag-btn${isActive ? " active" : ""}`}
                  onClick={() => {
                    onSelectTag?.(isActive ? "" : tag);
                    onClose();
                  }}
                  aria-pressed={isActive}
                >
                  #{tag}
                </button>
              );
            })}
          </div>
        )}

        <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
          <button
            type="button"
            className={`btn btn-sm rounded-pill px-3 ${
              board.likedByMe ? "btn-accent" : "btn-outline-dark"
            }`}
            onClick={() => onLike(board._id)}
            disabled={busyAction === `like:${board._id}`}
            aria-pressed={board.likedByMe}
          >
            <span aria-hidden="true">{board.likedByMe ? "♥" : "♡"}</span> Like (
            {board.likesCount || 0})
          </button>

          <button
            type="button"
            className={`btn btn-sm rounded-pill px-3 ${
              board.savedByMe ? "btn-dark" : "btn-outline-dark"
            }`}
            onClick={() => onSave(board._id)}
            disabled={busyAction === `save:${board._id}`}
            aria-pressed={board.savedByMe}
          >
            {board.savedByMe ? "Saved" : "Save"} ({board.savesCount || 0})
          </button>
        </div>

        <ReadOnlyBoardCanvas
          boardId={board._id}
          items={board.items || []}
          backgroundColor={board.backgroundColor || "#f7f3ec"}
        />

        <form
          onSubmit={handleRemixSubmit}
          className="p-3 rounded-3 border"
          style={{ background: "var(--paper)" }}
        >
          <h3 className="h5 mb-1">Remix into your account</h3>
          <p className="small text-body-secondary mb-2">
            Create an editable copy of this board in your workspace while crediting the
            original.
          </p>
          <div className="row g-2 align-items-end">
            <div className="col-12 col-md-6">
              <label htmlFor="remix-board-title" className="form-label small fw-semibold">
                New board title
              </label>
              <input
                id="remix-board-title"
                type="text"
                className="form-control form-control-sm"
                value={remixTitle}
                onChange={(event) => setRemixTitle(event.target.value)}
                maxLength={120}
                required
              />
            </div>
            <div className="col-6 col-md-3">
              <label
                htmlFor="remix-board-visibility"
                className="form-label small fw-semibold"
              >
                Visibility
              </label>
              <select
                id="remix-board-visibility"
                className="form-select form-select-sm"
                value={remixVisibility}
                onChange={(event) => setRemixVisibility(event.target.value)}
              >
                <option value="private">Private</option>
                <option value="public">Public</option>
              </select>
            </div>
            <div className="col-6 col-md-3 d-grid">
              <button
                type="submit"
                className="btn btn-accent btn-sm"
                disabled={busyAction === `remix:${board._id}`}
              >
                {busyAction === `remix:${board._id}` ? "Remixing..." : "Remix & edit"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
