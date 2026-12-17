import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../shared/AuthContext";
import { formatAuthError } from "./authErrors";
import PasswordInput from "./PasswordInput";
import { validateSignupForm } from "./validation";

export default function SignupPage() {
  const { user, loading, register } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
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

    const errors = validateSignupForm({ name, email, password, confirmPassword });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setServerError(formatAuthError(err, "signup"));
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
          <h1 className="h2 mb-2">Create your account</h1>
          <p className="text-body-secondary mb-4">
            Start collecting references, palettes, and shared mood boards.
          </p>

          {serverError && (
            <div className="alert alert-danger" role="alert">
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div className="mb-3">
              <label htmlFor="signup-name" className="form-label fw-semibold">
                Full name
              </label>
              <input
                id="signup-name"
                type="text"
                className={`form-control${fieldErrors.name ? " is-invalid" : ""}`}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  clearError("name");
                }}
                autoComplete="name"
                aria-invalid={Boolean(fieldErrors.name)}
                aria-describedby={fieldErrors.name ? "signup-name-error" : undefined}
                disabled={submitting}
                required
              />
              {fieldErrors.name && (
                <div id="signup-name-error" className="invalid-feedback">
                  {fieldErrors.name}
                </div>
              )}
            </div>

            <div className="mb-3">
              <label htmlFor="signup-email" className="form-label fw-semibold">
                Email address
              </label>
              <input
                id="signup-email"
                type="email"
                className={`form-control${fieldErrors.email ? " is-invalid" : ""}`}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearError("email");
                }}
                autoComplete="email"
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? "signup-email-error" : undefined}
                disabled={submitting}
                required
              />
              {fieldErrors.email && (
                <div id="signup-email-error" className="invalid-feedback">
                  {fieldErrors.email}
                </div>
              )}
            </div>

            <div className="mb-3">
              <label htmlFor="signup-password" className="form-label fw-semibold">
                Password
              </label>
              <PasswordInput
                id="signup-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  clearError("password");
                }}
                autoComplete="new-password"
                error={fieldErrors.password}
                describedBy={
                  fieldErrors.password ? "signup-password-error" : "signup-password-help"
                }
                disabled={submitting}
                showLabel="Show password"
                hideLabel="Hide password"
                required
              />
              <div id="signup-password-help" className="form-text">
                Use at least 8 characters.
              </div>
              {fieldErrors.password && (
                <div id="signup-password-error" className="invalid-feedback d-block">
                  {fieldErrors.password}
                </div>
              )}
            </div>

            <div className="mb-4">
              <label htmlFor="signup-confirm-password" className="form-label fw-semibold">
                Confirm password
              </label>
              <PasswordInput
                id="signup-confirm-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  clearError("confirmPassword");
                }}
                autoComplete="new-password"
                error={fieldErrors.confirmPassword}
                describedBy={
                  fieldErrors.confirmPassword ? "signup-confirm-error" : undefined
                }
                disabled={submitting}
                showLabel="Show confirm password"
                hideLabel="Hide confirm password"
                required
              />
              {fieldErrors.confirmPassword && (
                <div id="signup-confirm-error" className="invalid-feedback d-block">
                  {fieldErrors.confirmPassword}
                </div>
              )}
            </div>

            <button
              type="submit"
              className="btn btn-accent w-100 py-2"
              disabled={submitting}
            >
              {submitting ? "Creating account..." : "Sign up"}
            </button>
          </form>

          <p className="text-center mt-4 mb-0">
            Already have an account?{" "}
            <Link
              to="/login"
              state={{ from: location.state?.from }}
              className="link-dark fw-semibold"
            >
              Log in
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
