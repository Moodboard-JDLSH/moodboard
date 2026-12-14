import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <section className="py-5 text-center">
      <div className="surface-card p-4 p-md-5 mx-auto" style={{ maxWidth: "520px" }}>
        <p className="small text-uppercase fw-semibold text-body-secondary mb-2">
          Error 404
        </p>
        <h1 className="h2 mb-2">Page not found</h1>
        <p className="text-body-secondary mb-4">
          The moodboard or page you are looking for does not exist or may have moved.
        </p>
        <div className="d-flex flex-wrap justify-content-center gap-2">
          <Link to="/" className="btn btn-accent px-4">
            Back to home
          </Link>
          <Link to="/explore" className="btn btn-outline-dark rounded-pill px-4">
            Explore community
          </Link>
        </div>
      </div>
    </section>
  );
}
