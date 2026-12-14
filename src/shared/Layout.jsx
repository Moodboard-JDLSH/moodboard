import { useState } from "react";
import { Link, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "./AuthContext";

const links = [
  ["/explore", "Explore"],
  ["/generate", "Generate"],
  ["/team", "Team"],
];

function getInitials(name) {
  if (!name) {
    return "U";
  }
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() || "").join("") || "U";
}

export default function Layout() {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);
  const [navError, setNavError] = useState("");

  async function handleLogout() {
    setLoggingOut(true);
    setNavError("");
    try {
      await logout();
      navigate("/login");
    } catch (err) {
      setNavError(err.message || "Unable to log out right now");
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <>
      <nav
        aria-label="Primary navigation"
        className="container d-flex flex-wrap align-items-center gap-3 py-3"
      >
        <Link to="/" className="brand h4 me-auto mb-0 text-reset text-decoration-none">
          Moodboard
        </Link>
        {links.map(([to, label]) => (
          <Link key={to} to={to} className="link-dark">
            {label}
          </Link>
        ))}
        {loading ? (
          <span className="small text-body-secondary" role="status">
            Loading...
          </span>
        ) : user ? (
          <>
            <Link
              to="/profile"
              className="link-dark d-inline-flex align-items-center gap-2 text-decoration-none fw-semibold"
            >
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt="" className="avatar-badge" />
              ) : (
                <span className="avatar-badge" aria-hidden="true">
                  {getInitials(user.name)}
                </span>
              )}
              <span>{user.name}</span>
            </Link>
            <button
              type="button"
              className="btn btn-outline-dark btn-sm rounded-pill px-3"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              {loggingOut ? "Logging out..." : "Log out"}
            </button>
          </>
        ) : (
          <>
            <Link to="/login" className="link-dark">
              Log in
            </Link>
            <Link to="/signup" className="link-dark">
              Sign up
            </Link>
          </>
        )}
        <Link to="/editor" className="btn btn-accent">
          Start a board
        </Link>
      </nav>
      <main className="container py-4">
        {navError && (
          <div className="alert alert-danger py-2 mb-3" role="alert">
            {navError}
          </div>
        )}
        <Outlet />
      </main>
      <footer className="text-center py-5">Built by our team of five</footer>
    </>
  );
}
