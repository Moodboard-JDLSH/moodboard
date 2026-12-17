import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../shared/AuthContext";
import { formatAuthError } from "./authErrors";
import PasswordInput from "./PasswordInput";
import { validateLoginForm } from "./validation";

export default function LoginPage() {
  const { user, loading, login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const redirectTo = location.state?.from?.pathname || "/profile";

  if (loading) {
    return (
      <section className="py-5 text-center" role="status" aria-live="polite">
        <div className="spinner-border text-dark" aria-hidden="true" />
        <p className="mt-3 mb-0">Checking your session...</p>
      </section>
    );
  }

  if (user) {
    return <Navigate to={redirectTo} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError("");

    const errors = validateLoginForm({ email, password });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setServerError(formatAuthError(err, "login"));
    } finally {
      setSubmitting(false);
    }
  }

  function clearError(field) {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: "" }));
    }
  }

  return (
    <section className="row justify-content-center py-4">
      <div className="col-12 col-sm-10 col-md-7 col-lg-5">
        <div className="surface-card p-4 p-md-5">
          <h1 className="h2 mb-2">Welcome back</h1>
          <p className="text-body-secondary mb-4">
            Log in to access your boards, collaborators, and saved themes.
          </p>

          {location.state?.from && (
            <div className="alert alert-warning py-2" role="status">
              Please log in to view that page.
            </div>
          )}

          {serverError && (
            <div className="alert alert-danger" role="alert">
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div className="mb-3">
              <label htmlFor="login-email" className="form-label fw-semibold">
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                className={`form-control${fieldErrors.email ? " is-invalid" : ""}`}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearError("email");
                }}
                autoComplete="email"
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? "login-email-error" : undefined}
                disabled={submitting}
                required
              />
              {fieldErrors.email && (
                <div id="login-email-error" className="invalid-feedback">
                  {fieldErrors.email}
                </div>
              )}
            </div>

            <div className="mb-4">
              <label htmlFor="login-password" className="form-label fw-semibold">
                Password
              </label>
              <PasswordInput
                id="login-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  clearError("password");
                }}
                autoComplete="current-password"
                error={fieldErrors.password}
                describedBy={fieldErrors.password ? "login-password-error" : undefined}
                disabled={submitting}
                showLabel="Show password"
                hideLabel="Hide password"
                required
              />
              {fieldErrors.password && (
                <div id="login-password-error" className="invalid-feedback d-block">
                  {fieldErrors.password}
                </div>
              )}
            </div>

            <button
              type="submit"
              className="btn btn-accent w-100 py-2"
              disabled={submitting}
            >
              {submitting ? "Logging in..." : "Log in"}
            </button>
          </form>

          <p className="text-center mt-4 mb-0">
            New to Moodboard?{" "}
            <Link
              to="/signup"
              state={{ from: location.state?.from }}
              className="link-dark fw-semibold"
            >
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
