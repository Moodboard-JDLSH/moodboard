import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BOARD_CATEGORIES, CATEGORY_LABELS } from "./constants";
import { createBoard, deleteBoard, listBoards, updateBoard } from "./editorApi";

function formatUpdatedDate(dateValue) {
  if (!dateValue) {
    return "Just now";
  }
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) {
    return "Recently";
  }
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function parseTagsInput(raw) {
  return raw
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 15);
}

export default function BoardListPage() {
  const navigate = useNavigate();

  const [boards, setBoards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("uiux");
  const [visibility, setVisibility] = useState("private");
  const [tagsInput, setTagsInput] = useState("");
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState("");

  const [editingBoardId, setEditingBoardId] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCategory, setEditCategory] = useState("uiux");
  const [editVisibility, setEditVisibility] = useState("private");
  const [savingEdit, setSavingEdit] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const loadBoards = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await listBoards();
      setBoards(data.boards || []);
    } catch (err) {
      setError(err.message || "Unable to load your boards");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBoards();
  }, [loadBoards]);

  const filteredBoards = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return boards.filter((board) => {
      if (categoryFilter !== "all" && board.category !== categoryFilter) {
        return false;
      }
      if (!query) {
        return true;
      }
      const inTitle = board.title?.toLowerCase().includes(query);
      const inTags = (board.tags || []).some((tag) => tag.toLowerCase().includes(query));
      return inTitle || inTags;
    });
  }, [boards, categoryFilter, searchQuery]);

  async function handleCreateBoard(event) {
    event.preventDefault();
    setFormError("");
    const trimmed = title.trim();
    if (!trimmed) {
      setFormError("Please enter a board title.");
      return;
    }

    setCreating(true);
    try {
      const data = await createBoard({
        title: trimmed,
        category,
        visibility,
        tags: parseTagsInput(tagsInput),
      });
      navigate(`/editor/${data.board._id}`);
    } catch (err) {
      setFormError(err.message || "Unable to create board");
    } finally {
      setCreating(false);
    }
  }

  function startEditing(board) {
    setEditingBoardId(board._id);
    setEditTitle(board.title);
    setEditCategory(board.category);
    setEditVisibility(board.visibility);
    setConfirmDeleteId(null);
  }

  async function handleSaveEdit(event, board) {
    event.preventDefault();
    const trimmed = editTitle.trim();
    if (!trimmed) {
      setError("Board title cannot be empty.");
      return;
    }

    setSavingEdit(true);
    setError("");
    try {
      const payload = {
        title: trimmed,
        category: editCategory,
      };
      if (board.myRole === "owner") {
        payload.visibility = editVisibility;
      }
      const data = await updateBoard(board._id, payload);
      setBoards((prev) =>
        prev.map((entry) => (entry._id === board._id ? data.board : entry)),
      );
      setEditingBoardId(null);
    } catch (err) {
      setError(err.message || "Unable to update board");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeleteBoard(boardId) {
    setDeletingId(boardId);
    setError("");
    try {
      await deleteBoard(boardId);
      setBoards((prev) => prev.filter((entry) => entry._id !== boardId));
      setConfirmDeleteId(null);
    } catch (err) {
      setError(err.message || "Unable to delete board");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="py-3">
      <div className="d-flex flex-wrap align-items-end justify-content-between gap-3 mb-4">
        <div>
          <h1 className="h2 mb-1">Your moodboards</h1>
          <p className="text-body-secondary mb-0">
            Create a board, organize visual references, and export PNG snapshots.
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <input
            type="search"
            className="form-control"
            style={{ width: "220px" }}
            placeholder="Filter by title or tag..."
            aria-label="Filter boards by title or tag"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <select
            className="form-select"
            style={{ width: "160px" }}
            aria-label="Filter boards by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="all">All categories</option>
            {BOARD_CATEGORIES.map((entry) => (
              <option key={entry.value} value={entry.value}>
                {entry.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="surface-card p-4 mb-4">
        <h2 className="h4 mb-3">Create a new board</h2>
        {formError && (
          <div className="alert alert-danger py-2" role="alert">
            {formError}
          </div>
        )}
        <form onSubmit={handleCreateBoard} className="row g-3 align-items-end" noValidate>
          <div className="col-12 col-md-4">
            <label htmlFor="new-board-title" className="form-label fw-semibold">
              Board title
            </label>
            <input
              id="new-board-title"
              type="text"
              className="form-control"
              placeholder="e.g. Spring Lookbook"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              disabled={creating}
              required
            />
          </div>
          <div className="col-6 col-md-2">
            <label htmlFor="new-board-category" className="form-label fw-semibold">
              Category
            </label>
            <select
              id="new-board-category"
              className="form-select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              disabled={creating}
            >
              {BOARD_CATEGORIES.map((entry) => (
                <option key={entry.value} value={entry.value}>
                  {entry.label}
                </option>
              ))}
            </select>
          </div>
          <div className="col-6 col-md-2">
            <label htmlFor="new-board-visibility" className="form-label fw-semibold">
              Visibility
            </label>
            <select
              id="new-board-visibility"
              className="form-select"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value)}
              disabled={creating}
            >
              <option value="private">Private</option>
              <option value="public">Public</option>
            </select>
          </div>
          <div className="col-12 col-md-2">
            <label htmlFor="new-board-tags" className="form-label fw-semibold">
              Tags
            </label>
            <input
              id="new-board-tags"
              type="text"
              className="form-control"
              placeholder="minimal, linen"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              disabled={creating}
            />
          </div>
          <div className="col-12 col-md-2 d-grid">
            <button type="submit" className="btn btn-accent" disabled={creating}>
              {creating ? "Creating..." : "Create board"}
            </button>
          </div>
        </form>
      </div>

      {error && (
        <div
          className="alert alert-danger d-flex align-items-center justify-content-between gap-2"
          role="alert"
        >
          <span>{error}</span>
          <button
            type="button"
            className="btn btn-sm btn-outline-dark rounded-pill"
            onClick={loadBoards}
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="py-5 text-center" role="status" aria-live="polite">
          <div className="spinner-border text-dark" aria-hidden="true" />
          <p className="mt-3 mb-0">Loading your boards...</p>
        </div>
      ) : filteredBoards.length === 0 ? (
        <div className="surface-card p-5 text-center">
          <h2 className="h4 mb-2">
            {boards.length === 0 ? "No boards yet" : "No matching boards"}
          </h2>
          <p className="text-body-secondary mb-0">
            {boards.length === 0
              ? "Use the form above to start your first moodboard."
              : "Try clearing your search or category filter."}
          </p>
        </div>
      ) : (
        <div className="row row-cols-1 row-cols-md-2 row-cols-lg-3 g-4">
          {filteredBoards.map((board) => {
            const swatches = (board.items || [])
              .filter((item) => item.type === "swatch" && item.src)
              .slice(0, 4);
            const isEditing = editingBoardId === board._id;
            const isConfirmingDelete = confirmDeleteId === board._id;

            return (
              <div className="col" key={board._id}>
                <article className="surface-card p-4 h-100 d-flex flex-column">
                  <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
                    <span className="badge text-bg-light border">
                      {CATEGORY_LABELS[board.category] || board.category}
                    </span>
                    <span className="small text-body-secondary text-capitalize">
                      {board.visibility} · {board.myRole || "member"}
                    </span>
                  </div>

                  {isEditing ? (
                    <form
                      onSubmit={(e) => handleSaveEdit(e, board)}
                      className="d-grid gap-2 mb-3"
                    >
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        aria-label="Board title"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        maxLength={120}
                        disabled={savingEdit}
                        required
                      />
                      <div className="d-flex gap-2">
                        <select
                          className="form-select form-select-sm"
                          aria-label="Board category"
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value)}
                          disabled={savingEdit}
                        >
                          {BOARD_CATEGORIES.map((entry) => (
                            <option key={entry.value} value={entry.value}>
                              {entry.label}
                            </option>
                          ))}
                        </select>
                        {board.myRole === "owner" && (
                          <select
                            className="form-select form-select-sm"
                            aria-label="Board visibility"
                            value={editVisibility}
                            onChange={(e) => setEditVisibility(e.target.value)}
                            disabled={savingEdit}
                          >
                            <option value="private">Private</option>
                            <option value="public">Public</option>
                          </select>
                        )}
                      </div>
                      <div className="d-flex gap-2">
                        <button
                          type="submit"
                          className="btn btn-sm btn-accent"
                          disabled={savingEdit}
                        >
                          {savingEdit ? "Saving..." : "Save"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-dark rounded-pill"
                          onClick={() => setEditingBoardId(null)}
                          disabled={savingEdit}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <h2 className="h4 mb-1 text-break">{board.title}</h2>
                      <p className="small text-body-secondary mb-3">
                        {(board.items || []).length}{" "}
                        {(board.items || []).length === 1 ? "item" : "items"} · Updated{" "}
                        {formatUpdatedDate(board.updatedAt)}
                      </p>
                    </>
                  )}

                  {swatches.length > 0 && (
                    <div className="d-flex gap-2 mb-3" aria-label="Board color swatches">
                      {swatches.map((swatch) => (
                        <span
                          key={swatch.id}
                          title={swatch.text || swatch.src}
                          style={{
                            width: "26px",
                            height: "26px",
                            borderRadius: "8px",
                            backgroundColor: swatch.src,
                            border: "1px solid rgb(23 20 18 / 0.2)",
                          }}
                        />
                      ))}
                    </div>
                  )}

                  {(board.tags || []).length > 0 && (
                    <div className="d-flex flex-wrap gap-1 mb-3">
                      {board.tags.map((tag) => (
                        <span
                          key={tag}
                          className="small px-2 py-1 rounded-pill"
                          style={{ background: "var(--paper)" }}
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-auto pt-2 d-flex flex-wrap gap-2 align-items-center">
                    <Link
                      to={`/editor/${board._id}`}
                      className="btn btn-accent btn-sm px-3"
                    >
                      Open canvas
                    </Link>
                    {(board.myRole === "owner" || board.myRole === "editor") &&
                      !isEditing && (
                        <button
                          type="button"
                          className="btn btn-outline-dark btn-sm rounded-pill px-3"
                          onClick={() => startEditing(board)}
                        >
                          Edit details
                        </button>
                      )}
                    {board.myRole === "owner" &&
                      (isConfirmingDelete ? (
                        <div className="d-flex gap-1 ms-auto">
                          <button
                            type="button"
                            className="btn btn-danger btn-sm rounded-pill"
                            onClick={() => handleDeleteBoard(board._id)}
                            disabled={deletingId === board._id}
                          >
                            {deletingId === board._id ? "Deleting..." : "Confirm"}
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline-dark btn-sm rounded-pill"
                            onClick={() => setConfirmDeleteId(null)}
                            disabled={deletingId === board._id}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-outline-danger btn-sm rounded-pill ms-auto"
                          onClick={() => setConfirmDeleteId(board._id)}
                        >
                          Delete
                        </button>
                      ))}
                  </div>
                </article>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
