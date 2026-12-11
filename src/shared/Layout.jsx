import { Link, Outlet } from "react-router-dom";

const links = [
  ["/explore", "Explore"],
  ["/generate", "Generate"],
  ["/team", "Team"],
  ["/login", "Log in"],
];

export default function Layout() {
  return (
    <>
      <nav className="container d-flex flex-wrap align-items-center gap-3 py-3">
        <Link to="/" className="brand h4 me-auto mb-0 text-reset text-decoration-none">
          Moodboard
        </Link>
        {links.map(([to, label]) => (
          <Link key={to} to={to} className="link-dark">
            {label}
          </Link>
        ))}
        <Link to="/editor" className="btn btn-accent">
          Start a board
        </Link>
      </nav>
      <main className="container py-4">
        <Outlet />
      </main>
      <footer className="text-center py-5">Built by our team of five</footer>
    </>
  );
}
