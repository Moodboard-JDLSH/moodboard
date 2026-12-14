import { useState } from "react";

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

function renderPreviewTile(item, index, totalCount, boardTitle) {
  const isWide =
    index === 0 && (totalCount === 1 || totalCount === 3 || item.type === "image");
  const tileClass = `explore-collage-tile${isWide ? " explore-collage-tile-wide" : ""}`;

  if (item.type === "image" && item.src) {
    return (
      <div className={tileClass} key={item.id}>
        <img
          src={item.src}
          alt={item.text || `${boardTitle} preview`}
          className="w-100 d-block"
          style={{
            height: isWide ? "180px" : "120px",
            objectFit: "cover",
          }}
        />
      </div>
    );
  }

  if (item.type === "swatch") {
    return (
      <div className={tileClass} key={item.id}>
        <div
          style={{
            height: "74px",
            backgroundColor: item.src || "var(--accent)",
          }}
        />
        <div className="px-2 py-1 bg-white small">
          <span className="fw-semibold d-block text-truncate">
            {(item.src || "#ff6b57").toUpperCase()}
          </span>
          {item.text && (
            <span className="text-body-secondary d-block text-truncate">{item.text}</span>
          )}
        </div>
      </div>
    );
  }

  if (item.type === "note") {
    return (
      <div
        className={`${tileClass} p-2`}
        key={item.id}
        style={{ background: item.src || "var(--paper)" }}
      >
        <p className="small mb-0 text-break">{item.text || "Note"}</p>
      </div>
    );
  }

  if (item.type === "link") {
    return (
      <div className={`${tileClass} p-2 bg-white`} key={item.id}>
        <span className="badge text-bg-light border mb-1">Link</span>
        <p className="small fw-semibold mb-0 text-truncate">
          {item.text || item.src || "Reference link"}
        </p>
      </div>
    );
  }

  return (
    <div className={`${tileClass} p-2 bg-white`} key={item.id}>
      <p className="small mb-0 text-break">{item.text || "Moodboard note"}</p>
    </div>
  );
}

export default function ExploreCard({
  board,
  currentUserId,
  activeTag,
  busyAction,
  onSelectTag,
  onOpenPreview,
  onLike,
  onSave,
  onFollow,
  onRemix,
}) {
  const [avatarFailed, setAvatarFailed] = useState(false);

  const previewItems = [...(board.items || [])]
    .sort((a, b) => (a.z || 0) - (b.z || 0))
    .slice(0, 4);
  const isOwner = Boolean(currentUserId && board.owner?._id === currentUserId);
  const categoryLabel = CATEGORY_LABELS[board.category] || board.category;

  return (
    <div className="explore-masonry-item">
      <article className="surface-card explore-card p-3 d-flex flex-column gap-3">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
          <span className="badge text-bg-light border">{categoryLabel}</span>
          {board.remixOf ? (
            <span
              className="badge text-bg-light border text-truncate"
              style={{ maxWidth: "160px" }}
            >
              Remix of {board.remixOf.title}
            </span>
          ) : (
            <span className="small text-body-secondary">
              {(board.items || []).length}{" "}
              {(board.items || []).length === 1 ? "item" : "items"}
            </span>
          )}
        </div>

        <div
          role="button"
          tabIndex={0}
          className="text-start"
          aria-label={`Preview ${board.title}`}
          onClick={() => onOpenPreview(board)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              onOpenPreview(board);
            }
          }}
        >
          {previewItems.length > 0 ? (
            <div className="explore-collage mb-2">
              {previewItems.map((item, idx) =>
                renderPreviewTile(item, idx, previewItems.length, board.title),
              )}
            </div>
          ) : (
            <div
              className="rounded-3 p-4 text-center mb-2 border"
              style={{ background: "var(--paper)" }}
            >
              <span className="small text-body-secondary">{categoryLabel} board</span>
            </div>
          )}

          <h2 className="h5 mb-0 text-break">{board.title}</h2>
        </div>

        {(board.tags || []).length > 0 && (
          <div className="d-flex flex-wrap gap-1">
            {board.tags.map((tag) => {
              const isActive = activeTag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  className={`explore-tag-btn${isActive ? " active" : ""}`}
                  onClick={() => onSelectTag(isActive ? "" : tag)}
                  aria-pressed={isActive}
                >
                  #{tag}
                </button>
              );
            })}
          </div>
        )}

        <div className="d-flex align-items-center justify-content-between gap-2 pt-2 border-top">
          <div className="d-flex align-items-center gap-2 min-w-0">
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
            <div className="min-w-0">
              <div className="small fw-semibold text-truncate">
                {board.owner?.name || "Creator"}
              </div>
              <div className="small text-body-secondary">
                {board.owner?.followersCount || 0}{" "}
                {board.owner?.followersCount === 1 ? "follower" : "followers"}
              </div>
            </div>
          </div>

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

        <div className="d-flex flex-wrap align-items-center gap-2">
          <button
            type="button"
            className={`btn btn-sm rounded-pill px-3 ${
              board.likedByMe ? "btn-accent" : "btn-outline-dark"
            }`}
            onClick={() => onLike(board._id)}
            disabled={busyAction === `like:${board._id}`}
            aria-pressed={board.likedByMe}
            aria-label={board.likedByMe ? `Unlike ${board.title}` : `Like ${board.title}`}
          >
            <span aria-hidden="true">{board.likedByMe ? "♥" : "♡"}</span>{" "}
            <span>{board.likesCount || 0}</span>
          </button>

          <button
            type="button"
            className={`btn btn-sm rounded-pill px-3 ${
              board.savedByMe ? "btn-dark" : "btn-outline-dark"
            }`}
            onClick={() => onSave(board._id)}
            disabled={busyAction === `save:${board._id}`}
            aria-pressed={board.savedByMe}
            aria-label={board.savedByMe ? `Unsave ${board.title}` : `Save ${board.title}`}
          >
            {board.savedByMe ? "Saved" : "Save"} ({board.savesCount || 0})
          </button>

          <button
            type="button"
            className="btn btn-sm btn-accent ms-auto px-3"
            onClick={() => onRemix(board._id)}
            disabled={busyAction === `remix:${board._id}`}
          >
            {busyAction === `remix:${board._id}` ? "Remixing..." : "Remix"}
          </button>
        </div>
      </article>
    </div>
  );
}
