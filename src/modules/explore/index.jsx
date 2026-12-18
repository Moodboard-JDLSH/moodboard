import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../shared/AuthContext";
import BoardPreviewModal from "./BoardPreviewModal";
import ExploreCard from "./ExploreCard";
import {
  fetchExploreBoards,
  remixBoard,
  toggleBoardLike,
  toggleBoardSave,
  toggleCreatorFollow,
} from "./exploreApi";
import "./explore.css";

const CATEGORY_OPTIONS = [
  { value: "", label: "All" },
  { value: "uiux", label: "UI/UX" },
  { value: "fashion", label: "Fashion" },
  { value: "styling", label: "Styling" },
  { value: "interior", label: "Interior" },
  { value: "vision", label: "Vision board" },
];

export default function Explore() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [boards, setBoards] = useState([]);
  const [popularTags, setPopularTags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionNotice, setActionNotice] = useState("");
  const [authPrompt, setAuthPrompt] = useState(false);

  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [category, setCategory] = useState("");
  const [activeTag, setActiveTag] = useState("");
  const [scope, setScope] = useState("all");
  const [sort, setSort] = useState("recent");

  const [previewBoardId, setPreviewBoardId] = useState("");
  const [busyAction, setBusyAction] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!user && scope !== "all") {
      setScope("all");
    }
  }, [user, scope]);

  const loadBoards = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchExploreBoards({
        q: searchQuery,
        category,
        tag: activeTag,
        scope,
        sort,
      });
      setBoards(data.boards || []);
      setPopularTags((prev) =>
        scope === "all" || (data.popularTags || []).length > 0
          ? data.popularTags || []
          : prev,
      );
    } catch (err) {
      setError(err.message || "Unable to load community boards");
    } finally {
      setLoading(false);
    }
  }, [searchQuery, category, activeTag, scope, sort]);

  useEffect(() => {
    loadBoards();
  }, [loadBoards]);

  function requireSignedIn(actionLabel) {
    if (user) {
      return true;
    }
    setAuthPrompt(true);
    setActionNotice(`Log in to ${actionLabel}.`);
    return false;
  }

  async function handleLike(boardId) {
    if (!requireSignedIn("like boards")) {
      return;
    }
    setBusyAction(`like:${boardId}`);
    setError("");
    try {
      const res = await toggleBoardLike(boardId);
      setBoards((prev) =>
        prev.map((entry) =>
          entry._id === boardId
            ? { ...entry, likedByMe: res.liked, likesCount: res.likesCount }
            : entry,
        ),
      );
    } catch (err) {
      setError(err.message || "Unable to update like");
    } finally {
      setBusyAction("");
    }
  }

  async function handleSave(boardId) {
    if (!requireSignedIn("save boards")) {
      return;
    }
    setBusyAction(`save:${boardId}`);
    setError("");
    try {
      const res = await toggleBoardSave(boardId);
      setBoards((prev) => {
        const updated = prev.map((entry) =>
          entry._id === boardId
            ? { ...entry, savedByMe: res.saved, savesCount: res.savesCount }
            : entry,
        );
        if (scope === "saved" && !res.saved) {
          return updated.filter((entry) => entry._id !== boardId);
        }
        return updated;
      });
    } catch (err) {
      setError(err.message || "Unable to update saved state");
    } finally {
      setBusyAction("");
    }
  }

  async function handleFollow(creatorId) {
    if (!requireSignedIn("follow creators")) {
      return;
    }
    setBusyAction(`follow:${creatorId}`);
    setError("");
    try {
      const res = await toggleCreatorFollow(creatorId);
      setBoards((prev) => {
        const updated = prev.map((entry) =>
          entry.owner?._id === creatorId
            ? {
                ...entry,
                owner: {
                  ...entry.owner,
                  isFollowing: res.following,
                  followersCount: res.followersCount,
                },
              }
            : entry,
        );
        if (scope === "following" && !res.following) {
          return updated.filter((entry) => entry.owner?._id !== creatorId);
        }
        return updated;
      });
    } catch (err) {
      setError(err.message || "Unable to update follow status");
    } finally {
      setBusyAction("");
    }
  }

  async function handleRemix(boardId, payload = {}) {
    if (!requireSignedIn("remix boards into your account")) {
      return;
    }
    setBusyAction(`remix:${boardId}`);
    setError("");
    try {
      const res = await remixBoard(boardId, payload);
      setPreviewBoardId("");
      navigate(`/editor/${res.board._id}`);
    } catch (err) {
      setError(err.message || "Unable to remix board");
    } finally {
      setBusyAction("");
    }
  }

  function handleScopeChange(nextScope) {
    if (nextScope !== "all" && !user) {
      setAuthPrompt(true);
      setActionNotice(
        nextScope === "saved"
          ? "Log in to view your saved boards."
          : "Log in to view boards from creators you follow.",
      );
      return;
    }
    setAuthPrompt(false);
    setActionNotice("");
    setScope(nextScope);
  }

  function clearFilters() {
    setSearchInput("");
    setSearchQuery("");
    setCategory("");
    setActiveTag("");
    setScope("all");
    setSort("recent");
  }

  const previewBoard = boards.find((entry) => entry._id === previewBoardId) || null;
  const hasFilters = Boolean(searchQuery || category || activeTag || scope !== "all");

  return (
    <section className="py-3">
      <div className="d-flex flex-wrap align-items-end justify-content-between gap-3 mb-4">
        <div>
          <h1 className="display-6 mb-1">Explore community boards</h1>
          <p className="text-body-secondary mb-0">
            Browse public moodboards, follow creators, save favorites, or remix a board
            into your own workspace.
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          {user && (
            <Link to="/boards" className="btn btn-outline-dark rounded-pill px-3">
              My boards
            </Link>
          )}
          <Link to="/editor" className="btn btn-accent px-3">
            Start a board
          </Link>
        </div>
      </div>

      <div className="surface-card p-3 p-md-4 mb-4">
        <div className="row g-3 align-items-center mb-3">
          <div className="col-12 col-md-5">
            <label htmlFor="explore-search" className="visually-hidden">
              Search public boards by title or tag
            </label>
            <div className="input-group">
              <input
                id="explore-search"
                type="search"
                className="form-control"
                placeholder="Search by title or tag..."
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                maxLength={80}
              />
              {searchInput && (
                <button
                  type="button"
                  className="btn btn-outline-dark"
                  onClick={() => {
                    setSearchInput("");
                    setSearchQuery("");
                  }}
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="col-12 col-md-4 d-flex flex-wrap gap-2">
            <button
              type="button"
              className={`explore-filter-pill${scope === "all" ? " active" : ""}`}
              onClick={() => handleScopeChange("all")}
              aria-pressed={scope === "all"}
            >
              All public
            </button>
            <button
              type="button"
              className={`explore-filter-pill${scope === "saved" ? " active" : ""}`}
              onClick={() => handleScopeChange("saved")}
              aria-pressed={scope === "saved"}
            >
              Saved
            </button>
            <button
              type="button"
              className={`explore-filter-pill${scope === "following" ? " active" : ""}`}
              onClick={() => handleScopeChange("following")}
              aria-pressed={scope === "following"}
            >
              Following
            </button>
          </div>

          <div className="col-12 col-md-3">
            <label htmlFor="explore-sort" className="visually-hidden">
              Sort boards
            </label>
            <select
              id="explore-sort"
              className="form-select"
              value={sort}
              onChange={(event) => setSort(event.target.value)}
            >
              <option value="recent">Newest first</option>
              <option value="popular">Most liked</option>
            </select>
          </div>
        </div>

        <div
          className="d-flex flex-wrap align-items-center gap-2 mb-2"
          role="group"
          aria-label="Filter by category"
        >
          {CATEGORY_OPTIONS.map((option) => {
            const active = category === option.value;
            return (
              <button
                key={option.value || "all"}
                type="button"
                className={`explore-filter-pill${active ? " active" : ""}`}
                onClick={() => setCategory(option.value)}
                aria-pressed={active}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        {popularTags.length > 0 && (
          <div className="d-flex flex-wrap align-items-center gap-2 pt-2 mt-2 border-top">
            <span className="small text-body-secondary fw-semibold">Tags:</span>
            {popularTags.map((tag) => {
              const active = activeTag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  className={`explore-tag-btn${active ? " active" : ""}`}
                  onClick={() => setActiveTag(active ? "" : tag)}
                  aria-pressed={active}
                >
                  #{tag}
                </button>
              );
            })}
            {hasFilters && (
              <button
                type="button"
                className="btn btn-link btn-sm text-dark ms-auto p-0"
                onClick={clearFilters}
              >
                Reset filters
              </button>
            )}
          </div>
        )}
      </div>

      {authPrompt && actionNotice && (
        <div
          className="alert alert-warning d-flex flex-wrap align-items-center justify-content-between gap-2"
          role="status"
        >
          <span>{actionNotice}</span>
          <div className="d-flex gap-2">
            <Link to="/login" className="btn btn-sm btn-accent">
              Log in
            </Link>
            <button
              type="button"
              className="btn btn-sm btn-outline-dark rounded-pill"
              onClick={() => {
                setAuthPrompt(false);
                setActionNotice("");
              }}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {error && (
        <div
          className="alert alert-danger d-flex flex-wrap align-items-center justify-content-between gap-2"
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
          <p className="mt-3 mb-0">Loading community wall...</p>
        </div>
      ) : boards.length === 0 ? (
        <div className="surface-card p-5 text-center">
          <h2 className="h4 mb-2">No matching boards found</h2>
          <p className="text-body-secondary mb-3">
            {scope === "saved"
              ? "You have not saved any public boards yet."
              : scope === "following"
                ? "Follow creators on the community wall to see their public boards here."
                : "Try adjusting your search keywords, tag, or category filter."}
          </p>
          {hasFilters && (
            <button type="button" className="btn btn-accent" onClick={clearFilters}>
              Show all public boards
            </button>
          )}
        </div>
      ) : (
        <div className="explore-masonry">
          {boards.map((board) => (
            <ExploreCard
              key={board._id}
              board={board}
              currentUserId={user?._id || ""}
              activeTag={activeTag}
              busyAction={busyAction}
              onSelectTag={setActiveTag}
              onOpenPreview={(selected) => setPreviewBoardId(selected._id)}
              onLike={handleLike}
              onSave={handleSave}
              onFollow={handleFollow}
              onRemix={handleRemix}
            />
          ))}
        </div>
      )}

      <BoardPreviewModal
        board={previewBoard}
        currentUserId={user?._id || ""}
        activeTag={activeTag}
        busyAction={busyAction}
        onClose={() => setPreviewBoardId("")}
        onSelectTag={setActiveTag}
        onLike={handleLike}
        onSave={handleSave}
        onFollow={handleFollow}
        onRemix={handleRemix}
      />
    </section>
  );
}
