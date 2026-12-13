import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../../shared/AuthContext";
import { fetchSharedBoard } from "./collabApi";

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

export default function SharePage() {
  const { token } = useParams();
  const { user } = useAuth();

  const [board, setBoard] = useState(null);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadShare = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchSharedBoard(token);
      setBoard(data.board);
      setComments(data.comments || []);
    } catch (err) {
      setError(err.message || "Unable to load shared board");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadShare();
  }, [loadShare]);

  if (loading) {
    return (
      <section className="py-5 text-center" role="status" aria-live="polite">
        <div className="spinner-border text-dark" aria-hidden="true" />
        <p className="mt-3 mb-0">Loading shared moodboard...</p>
      </section>
    );
  }

  if (error || !board) {
    return (
      <section className="py-5 text-center">
        <div className="surface-card p-4 mx-auto" style={{ maxWidth: "480px" }}>
          <h1 className="h3 mb-2">Share link unavailable</h1>
          <p className="text-body-secondary mb-3">
            {error || "This link may have expired or the board is no longer available."}
          </p>
          <div className="d-flex justify-content-center gap-2">
            <Link to="/explore" className="btn btn-accent">
              Explore boards
            </Link>
            <button
              type="button"
              className="btn btn-outline-dark rounded-pill"
              onClick={loadShare}
            >
              Retry
            </button>
          </div>
        </div>
      </section>
    );
  }

  const sortedItems = [...(board.items || [])].sort((a, b) => (a.z || 0) - (b.z || 0));

  return (
    <section className="py-3">
      <div className="surface-card p-4 mb-4">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div>
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              <span className="badge text-bg-light border text-uppercase">
                {board.category}
              </span>
              <span className="badge text-bg-secondary">Shared view</span>
            </div>
            <h1 className="h2 mb-1">{board.title}</h1>
            <p className="small text-body-secondary mb-0">
              Curated by {board.owner?.name || "Creator"} · Updated{" "}
              {formatDate(board.updatedAt)}
            </p>
          </div>

          <div className="d-flex flex-wrap gap-2">
            {user ? (
              <>
                <Link to={`/editor/${board._id}`} className="btn btn-accent btn-sm px-3">
                  Open in editor
                </Link>
                <Link
                  to={`/team/${board._id}`}
                  className="btn btn-outline-dark btn-sm rounded-pill px-3"
                >
                  Open team
                </Link>
              </>
            ) : (
              <Link to="/login" className="btn btn-accent btn-sm px-3">
                Log in to collaborate
              </Link>
            )}
          </div>
        </div>

        {(board.tags || []).length > 0 && (
          <div className="d-flex flex-wrap gap-1 mt-3">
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
      </div>

      {sortedItems.length === 0 ? (
        <div className="surface-card p-5 text-center mb-4">
          <p className="fw-semibold mb-1">No items on this board yet</p>
          <p className="small text-body-secondary mb-0">
            Check back soon as the creator adds visual references.
          </p>
        </div>
      ) : (
        <div className="row row-cols-1 row-cols-sm-2 row-cols-lg-3 g-3 mb-4">
          {sortedItems.map((item) => (
            <div className="col" key={item.id}>
              <div
                className="surface-card p-3 h-100 d-flex flex-column"
                style={{
                  background: item.type === "note" ? item.src || "#ffe29a" : "#ffffff",
                }}
              >
                <span className="badge text-bg-light border align-self-start mb-2 text-uppercase">
                  {item.type}
                </span>

                {item.type === "image" && item.src && (
                  <img
                    src={item.src}
                    alt={item.text || "Moodboard image"}
                    className="img-fluid rounded-3 mb-2"
                    style={{ maxHeight: "240px", objectFit: "cover" }}
                  />
                )}

                {item.type === "swatch" && (
                  <div
                    className="rounded-3 mb-2 border"
                    style={{
                      height: "120px",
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

                {item.text && <p className="mb-0 text-break">{item.text}</p>}
                {item.type === "swatch" && item.src && (
                  <p className="small fw-semibold mt-1 mb-0">{item.src.toUpperCase()}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="surface-card p-4">
        <h2 className="h4 mb-3">Comments ({comments.length})</h2>
        {comments.length === 0 ? (
          <p className="small text-body-secondary mb-0">No comments yet.</p>
        ) : (
          <ul className="list-group list-group-flush">
            {comments.map((comment) => (
              <li key={comment._id} className="list-group-item px-0 py-2">
                <div className="fw-semibold small">
                  {comment.author?.name || "Member"}
                </div>
                <p className="mb-0 text-break">{comment.text}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
