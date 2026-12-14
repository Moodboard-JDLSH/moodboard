import { useEffect, useState } from "react";

const CATEGORY_LABELS = {
  uiux: "UI/UX",
  fashion: "Fashion",
  styling: "Styling",
  interior: "Interior",
  vision: "Vision board",
};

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
  busyAction,
  onClose,
  onLike,
  onSave,
  onFollow,
  onRemix,
}) {
  const [remixTitle, setRemixTitle] = useState("");
  const [remixVisibility, setRemixVisibility] = useState("private");

  useEffect(() => {
    if (board) {
      setRemixTitle(`${board.title} (Remix)`.slice(0, 120));
      setRemixVisibility("private");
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

  const sortedItems = [...(board.items || [])].sort((a, b) => (a.z || 0) - (b.z || 0));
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
        className="explore-modal-dialog p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="explore-modal-title"
      >
        <div className="d-flex flex-wrap align-items-start justify-content-between gap-3 mb-3">
          <div>
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              <span className="badge text-bg-light border">
                {CATEGORY_LABELS[board.category] || board.category}
              </span>
              {board.remixOf && (
                <span className="badge text-bg-light border">
                  Remixed from {board.remixOf.title}
                </span>
              )}
            </div>
            <h2 id="explore-modal-title" className="h3 mb-1 text-break">
              {board.title}
            </h2>
            <p className="small text-body-secondary mb-0">
              By {board.owner?.name || "Creator"} · {board.owner?.followersCount || 0}{" "}
              {board.owner?.followersCount === 1 ? "follower" : "followers"} · Updated{" "}
              {formatDate(board.updatedAt)}
            </p>
          </div>

          <button
            type="button"
            className="btn btn-outline-dark btn-sm rounded-pill px-3"
            onClick={onClose}
            aria-label="Close preview"
          >
            Close
          </button>
        </div>

        <div className="d-flex flex-wrap align-items-center gap-2 mb-4">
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
              {board.owner.isFollowing ? "Following creator" : "Follow creator"}
            </button>
          )}
        </div>

        {sortedItems.length === 0 ? (
          <div
            className="p-4 text-center rounded-3 mb-4"
            style={{ background: "var(--paper)" }}
          >
            <p className="mb-0 text-body-secondary">This board has no items yet.</p>
          </div>
        ) : (
          <div className="row row-cols-1 row-cols-sm-2 row-cols-md-3 g-3 mb-4">
            {sortedItems.map((item) => (
              <div className="col" key={item.id}>
                <div
                  className="surface-card p-3 h-100 d-flex flex-column"
                  style={{
                    background:
                      item.type === "note" ? item.src || "var(--paper)" : "#ffffff",
                  }}
                >
                  <span className="badge text-bg-light border align-self-start mb-2 text-uppercase">
                    {item.type}
                  </span>

                  {item.type === "image" && item.src && (
                    <img
                      src={item.src}
                      alt={item.text || board.title}
                      className="img-fluid rounded-3 mb-2"
                      style={{ maxHeight: "200px", objectFit: "cover" }}
                    />
                  )}

                  {item.type === "swatch" && (
                    <div
                      className="rounded-3 mb-2 border"
                      style={{
                        height: "96px",
                        backgroundColor: item.src || "var(--accent)",
                      }}
                    />
                  )}

                  {item.type === "link" && item.src && (
                    <a
                      href={item.src}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="small link-dark text-break mb-2"
                    >
                      {item.src}
                    </a>
                  )}

                  {item.text && <p className="small mb-0 text-break">{item.text}</p>}
                  {item.type === "swatch" && item.src && (
                    <p className="small fw-semibold mt-1 mb-0">
                      {item.src.toUpperCase()}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <form
          onSubmit={handleRemixSubmit}
          className="p-3 rounded-3 border"
          style={{ background: "var(--paper)" }}
        >
          <h3 className="h5 mb-2">Remix into your account</h3>
          <p className="small text-body-secondary mb-3">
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
