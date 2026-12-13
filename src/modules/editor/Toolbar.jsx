import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { MAX_ZOOM, MIN_ZOOM, ZOOM_STEP } from "./constants";

export default function Toolbar({
  board,
  canEdit,
  presence = [],
  canUndo,
  canRedo,
  zoom,
  saveState,
  saveError,
  uploading,
  previewLoading,
  onAddNote,
  onAddText,
  onAddSwatch,
  onUploadFile,
  onAddLink,
  onUndo,
  onRedo,
  onZoomChange,
  onResetView,
  onManualSave,
  onExportPng,
}) {
  const fileInputRef = useRef(null);
  const [linkFormOpen, setLinkFormOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkError, setLinkError] = useState("");

  async function handleLinkSubmit(event) {
    event.preventDefault();
    const trimmed = linkUrl.trim();
    if (!trimmed) {
      setLinkError("Enter a URL to preview.");
      return;
    }
    setLinkError("");
    const ok = await onAddLink(trimmed);
    if (ok) {
      setLinkUrl("");
      setLinkFormOpen(false);
    }
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) {
      onUploadFile(file);
    }
  }

  const saveLabel =
    saveState === "saving"
      ? "Saving..."
      : saveState === "dirty"
        ? "Unsaved changes"
        : saveState === "error"
          ? "Save failed"
          : "All changes saved";

  return (
    <div className="surface-card p-3 mb-3">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div className="d-flex flex-wrap align-items-center gap-2">
          <Link to="/boards" className="btn btn-outline-dark btn-sm rounded-pill px-3">
            All boards
          </Link>
          <h1 className="h4 mb-0 text-break">{board.title}</h1>
          <span className="badge text-bg-light border text-capitalize">
            {board.myRole || "viewer"}
          </span>
          {!canEdit && <span className="badge text-bg-secondary">View only</span>}
        </div>

        <div className="d-flex flex-wrap align-items-center gap-2">
          {presence.length > 0 && (
            <div
              className="d-flex flex-wrap align-items-center gap-1"
              aria-label="Online collaborators"
            >
              {presence.map((member) => (
                <span
                  key={member.userId}
                  className="badge text-bg-light border d-inline-flex align-items-center gap-1"
                  title={`${member.name} (${member.role})`}
                >
                  <span
                    style={{
                      width: "8px",
                      height: "8px",
                      borderRadius: "50%",
                      backgroundColor: member.color || "var(--accent)",
                    }}
                  />
                  <span>{member.name}</span>
                </span>
              ))}
            </div>
          )}
          <Link
            to={`/team/${board._id}`}
            className="btn btn-outline-dark btn-sm rounded-pill px-3"
          >
            Team
          </Link>
          <span
            className={`small fw-semibold ${
              saveState === "error" ? "text-danger" : "text-body-secondary"
            }`}
            role="status"
            aria-live="polite"
          >
            {saveLabel}
          </span>
          {canEdit && (
            <button
              type="button"
              className="btn btn-outline-dark btn-sm rounded-pill px-3"
              onClick={onManualSave}
              disabled={saveState === "saving"}
            >
              Save
            </button>
          )}
          <button
            type="button"
            className="btn btn-accent btn-sm px-3"
            onClick={onExportPng}
          >
            Export PNG
          </button>
        </div>
      </div>

      {saveState === "error" && saveError && (
        <div className="alert alert-danger py-2 mb-3" role="alert">
          {saveError}
        </div>
      )}

      <div className="d-flex flex-wrap align-items-center gap-2">
        {canEdit && (
          <>
            <div className="btn-group btn-group-sm" role="group" aria-label="Add items">
              <button type="button" className="btn btn-outline-dark" onClick={onAddNote}>
                + Note
              </button>
              <button type="button" className="btn btn-outline-dark" onClick={onAddText}>
                + Text
              </button>
              <button
                type="button"
                className="btn btn-outline-dark"
                onClick={onAddSwatch}
              >
                + Swatch
              </button>
              <button
                type="button"
                className="btn btn-outline-dark"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
              >
                {uploading ? "Uploading..." : "+ Image"}
              </button>
              <button
                type="button"
                className="btn btn-outline-dark"
                onClick={() => {
                  setLinkFormOpen((prev) => !prev);
                  setLinkError("");
                }}
                aria-expanded={linkFormOpen}
              >
                + Link
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="d-none"
              aria-label="Upload image file"
              onChange={handleFileChange}
            />

            <div className="btn-group btn-group-sm" role="group" aria-label="History">
              <button
                type="button"
                className="btn btn-outline-dark"
                onClick={onUndo}
                disabled={!canUndo}
                title="Undo (Ctrl+Z)"
              >
                Undo
              </button>
              <button
                type="button"
                className="btn btn-outline-dark"
                onClick={onRedo}
                disabled={!canRedo}
                title="Redo (Ctrl+Y)"
              >
                Redo
              </button>
            </div>
          </>
        )}

        <div
          className="btn-group btn-group-sm ms-auto"
          role="group"
          aria-label="Canvas zoom"
        >
          <button
            type="button"
            className="btn btn-outline-dark"
            onClick={() =>
              onZoomChange(Math.max(MIN_ZOOM, Number((zoom - ZOOM_STEP).toFixed(2))))
            }
            aria-label="Zoom out"
          >
            -
          </button>
          <button
            type="button"
            className="btn btn-outline-dark"
            onClick={onResetView}
            title="Reset zoom and position"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            className="btn btn-outline-dark"
            onClick={() =>
              onZoomChange(Math.min(MAX_ZOOM, Number((zoom + ZOOM_STEP).toFixed(2))))
            }
            aria-label="Zoom in"
          >
            +
          </button>
        </div>
      </div>

      {linkFormOpen && canEdit && (
        <form onSubmit={handleLinkSubmit} className="mt-3 pt-3 border-top" noValidate>
          <div className="row g-2 align-items-center">
            <div className="col-12 col-sm">
              <label htmlFor="link-preview-url" className="visually-hidden">
                Link URL
              </label>
              <input
                id="link-preview-url"
                type="url"
                className="form-control form-control-sm"
                placeholder="https://example.com/article"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                disabled={previewLoading}
              />
            </div>
            <div className="col-auto d-flex gap-2">
              <button
                type="submit"
                className="btn btn-accent btn-sm px-3"
                disabled={previewLoading}
              >
                {previewLoading ? "Fetching..." : "Add preview card"}
              </button>
              <button
                type="button"
                className="btn btn-outline-dark btn-sm rounded-pill"
                onClick={() => setLinkFormOpen(false)}
                disabled={previewLoading}
              >
                Cancel
              </button>
            </div>
          </div>
          {linkError && <div className="text-danger small mt-1">{linkError}</div>}
        </form>
      )}
    </div>
  );
}
