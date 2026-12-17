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
  exporting = false,
  onUndo,
  onRedo,
  onZoomChange,
  onResetView,
  onManualSave,
  onExportPng,
}) {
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
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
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
            disabled={exporting}
          >
            {exporting ? "Exporting..." : "Export PNG"}
          </button>
        </div>
      </div>

      {saveState === "error" && saveError && (
        <div className="alert alert-danger py-2 mb-2" role="alert">
          {saveError}
        </div>
      )}

      <div className="d-flex flex-wrap align-items-center gap-2">
        {canEdit && (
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
    </div>
  );
}
