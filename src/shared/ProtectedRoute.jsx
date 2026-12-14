import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";

export default function ProtectedRoute() {
  const { user, loading, sessionError, refreshUser } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <section className="py-5 text-center" role="status" aria-live="polite">
        <div className="spinner-border text-dark" aria-hidden="true" />
        <p className="mt-3 mb-0">Checking your session...</p>
      </section>
    );
  }

  if (sessionError) {
    return (
      <section className="py-5 text-center">
        <div className="surface-card p-4 mx-auto" style={{ maxWidth: "460px" }}>
          <h1 className="h3 mb-2">Session check failed</h1>
          <p className="text-body-secondary mb-3">{sessionError}</p>
          <button type="button" className="btn btn-accent px-4" onClick={refreshUser}>
            Retry
          </button>
        </div>
      </section>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}
