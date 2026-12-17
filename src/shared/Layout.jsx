import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "./AuthContext";

const links = [
  ["/", "Home"],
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
  const location = useLocation();
  const [loggingOut, setLoggingOut] = useState(false);
  const [navError, setNavError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  async function handleLogout() {
    setLoggingOut(true);
    setNavError("");
    try {
      await logout();
      setMenuOpen(false);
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
        className="navbar navbar-expand-md container py-3"
      >
        <div className="container-fluid px-0">
          <Link
            to="/"
            className="brand brand-link h4 mb-0 text-reset text-decoration-none"
            title="Moodboard home"
            aria-label="Moodboard home"
          >
            Moodboard
          </Link>

          <button
            type="button"
            className="navbar-toggler"
            aria-controls="primary-nav-menu"
            aria-expanded={menuOpen}
            aria-label="Toggle navigation menu"
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <span className="navbar-toggler-icon" />
          </button>

          <div
            id="primary-nav-menu"
            className={`collapse navbar-collapse${menuOpen ? " show" : ""}`}
          >
            <div className="navbar-nav ms-md-auto align-items-md-center gap-2 pt-3 pt-md-0">
              {links.map(([to, label]) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === "/"}
                  className={({ isActive }) =>
                    `nav-menu-link${isActive ? " active" : ""}`
                  }
                >
                  {label}
                </NavLink>
              ))}

              {loading ? (
                <span className="small text-body-secondary px-2" role="status">
                  Loading...
                </span>
              ) : user ? (
                <>
                  <NavLink
                    to="/profile"
                    className={({ isActive }) =>
                      `nav-menu-link fw-semibold${isActive ? " active" : ""}`
                    }
                  >
                    {user.avatarUrl ? (
                      <img src={user.avatarUrl} alt="" className="avatar-badge" />
                    ) : (
                      <span className="avatar-badge" aria-hidden="true">
                        {getInitials(user.name)}
                      </span>
                    )}
                    <span>{user.name}</span>
                  </NavLink>
                  <button
                    type="button"
                    className="btn btn-outline-dark btn-sm rounded-pill px-3 align-self-start align-self-md-center"
                    onClick={handleLogout}
                    disabled={loggingOut}
                  >
                    {loggingOut ? "Logging out..." : "Log out"}
                  </button>
                </>
              ) : (
                <>
                  <NavLink
                    to="/login"
                    className={({ isActive }) =>
                      `nav-menu-link${isActive ? " active" : ""}`
                    }
                  >
                    Log in
                  </NavLink>
                  <NavLink
                    to="/signup"
                    className={({ isActive }) =>
                      `nav-menu-link${isActive ? " active" : ""}`
                    }
                  >
                    Sign up
                  </NavLink>
                </>
              )}

              <Link
                to="/editor"
                className="btn btn-accent align-self-start align-self-md-center"
              >
                Start a board
              </Link>
            </div>
          </div>
        </div>
      </nav>

      <main className="container py-4">
        {navError && (
          <div className="alert alert-danger py-2 mb-3" role="alert">
            {navError}
          </div>
        )}
        <Outlet />
      </main>

      <footer className="text-center py-5">
        <div className="container d-flex flex-wrap justify-content-center align-items-center gap-3">
          <Link to="/" className="link-dark fw-semibold">
            Home
          </Link>
          <span aria-hidden="true">·</span>
          <span>Built by our team of five</span>
        </div>
      </footer>
    </>
  );
}
