import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../shared/AuthContext";
import { validateProfileForm } from "./validation";

function getInitials(name) {
  if (!name) {
    return "U";
  }
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() || "").join("") || "U";
}

function formatDate(dateString) {
  if (!dateString) {
    return "Recently joined";
  }
  const parsed = new Date(dateString);
  if (Number.isNaN(parsed.getTime())) {
    return "Recently joined";
  }
  return parsed.toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export default function ProfilePage() {
  const { user, loading, logout, updateProfile } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name || "");
      setAvatarUrl(user.avatarUrl || "");
      setAvatarFailed(false);
    }
  }, [user]);

  if (loading) {
    return (
      <section className="py-5 text-center" role="status" aria-live="polite">
        <div className="spinner-border text-dark" aria-hidden="true" />
        <p className="mt-3 mb-0">Loading your profile...</p>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="py-5 text-center">
        <div className="surface-card p-4 mx-auto" style={{ maxWidth: 460 }}>
          <h1 className="h3 mb-2">No profile loaded</h1>
          <p className="text-body-secondary mb-3">
            Log in to view and manage your account details.
          </p>
          <Link to="/login" className="btn btn-accent">
            Log in
          </Link>
        </div>
      </section>
    );
  }

  async function handleSave(event) {
    event.preventDefault();
    setServerError("");
    setSuccessMessage("");

    const errors = validateProfileForm({
      name,
      avatarUrl,
      initialAvatarUrl: user.avatarUrl || "",
    });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    const payload = { name: name.trim() };
    const trimmedAvatar = avatarUrl.trim();
    if (trimmedAvatar !== (user.avatarUrl || "")) {
      payload.avatarUrl = trimmedAvatar;
    }

    setSaving(true);
    try {
      await updateProfile(payload);
      setSuccessMessage("Profile updated.");
      setAvatarFailed(false);
    } catch (err) {
      setServerError(err.message || "Unable to update profile");
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    setServerError("");
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (err) {
      setServerError(err.message || "Unable to log out");
    } finally {
      setLoggingOut(false);
    }
  }

  function handleReset() {
    setName(user.name || "");
    setAvatarUrl(user.avatarUrl || "");
    setFieldErrors({});
    setServerError("");
    setSuccessMessage("");
    setAvatarFailed(false);
  }

  const showAvatarImage = Boolean(user.avatarUrl) && !avatarFailed;

  return (
    <section className="py-4">
      <div className="row g-4 justify-content-center">
        <div className="col-12 col-lg-4">
          <div className="surface-card p-4 h-100 d-flex flex-column">
            <div className="d-flex align-items-center gap-3 mb-4">
              {showAvatarImage ? (
                <img
                  src={user.avatarUrl}
                  alt={`${user.name} avatar`}
                  className="avatar-badge avatar-badge-lg"
                  onError={() => setAvatarFailed(true)}
                />
              ) : (
                <span
                  className="avatar-badge avatar-badge-lg"
                  aria-label={`${user.name} initials`}
                >
                  {getInitials(user.name)}
                </span>
              )}
              <div className="min-w-0">
                <h1 className="h3 mb-1 text-break">{user.name}</h1>
                <p className="mb-0 text-body-secondary text-break">{user.email}</p>
              </div>
            </div>

            <dl className="mb-4">
              <dt className="small text-body-secondary">Member since</dt>
              <dd className="mb-3">{formatDate(user.createdAt)}</dd>
              <dt className="small text-body-secondary">Avatar status</dt>
              <dd className="mb-0">
                {user.avatarUrl
                  ? "Custom avatar active"
                  : "No avatar URL added yet — using initials."}
              </dd>
            </dl>

            <div className="mt-auto d-grid gap-2">
              <Link to="/editor" className="btn btn-accent">
                Open board editor
              </Link>
              <Link to="/explore" className="btn btn-outline-dark rounded-pill">
                Explore community boards
              </Link>
              <button
                type="button"
                className="btn btn-outline-dark rounded-pill"
                onClick={handleLogout}
                disabled={loggingOut}
              >
                {loggingOut ? "Logging out..." : "Log out"}
              </button>
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-6">
          <div className="surface-card p-4 p-md-5 h-100">
            <h2 className="h3 mb-2">Account settings</h2>
            <p className="text-body-secondary mb-4">
              Update your display name or link a profile image URL.
            </p>

            {serverError && (
              <div className="alert alert-danger" role="alert">
                {serverError}
              </div>
            )}

            {successMessage && (
              <div className="alert alert-success" role="status">
                {successMessage}
              </div>
            )}

            <form onSubmit={handleSave} noValidate>
              <div className="mb-3">
                <label htmlFor="profile-name" className="form-label fw-semibold">
                  Display name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  className={`form-control${fieldErrors.name ? " is-invalid" : ""}`}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (fieldErrors.name) {
                      setFieldErrors((prev) => ({ ...prev, name: "" }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={fieldErrors.name ? "profile-name-error" : undefined}
                  disabled={saving}
                  required
                />
                {fieldErrors.name && (
                  <div id="profile-name-error" className="invalid-feedback">
                    {fieldErrors.name}
                  </div>
                )}
              </div>

              <div className="mb-3">
                <label htmlFor="profile-email" className="form-label fw-semibold">
                  Email address
                </label>
                <input
                  id="profile-email"
                  type="email"
                  className="form-control"
                  value={user.email}
                  readOnly
                  disabled
                />
              </div>

              <div className="mb-4">
                <label htmlFor="profile-avatar" className="form-label fw-semibold">
                  Avatar image URL
                </label>
                <input
                  id="profile-avatar"
                  type="url"
                  className={`form-control${fieldErrors.avatarUrl ? " is-invalid" : ""}`}
                  placeholder="https://example.com/avatar.jpg"
                  value={avatarUrl}
                  onChange={(e) => {
                    setAvatarUrl(e.target.value);
                    if (fieldErrors.avatarUrl) {
                      setFieldErrors((prev) => ({ ...prev, avatarUrl: "" }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.avatarUrl)}
                  aria-describedby={
                    fieldErrors.avatarUrl ? "profile-avatar-error" : "profile-avatar-help"
                  }
                  disabled={saving}
                />
                <div id="profile-avatar-help" className="form-text">
                  Leave blank to show your initials badge.
                </div>
                {fieldErrors.avatarUrl && (
                  <div id="profile-avatar-error" className="invalid-feedback">
                    {fieldErrors.avatarUrl}
                  </div>
                )}
              </div>

              <div className="d-flex flex-wrap gap-2">
                <button type="submit" className="btn btn-accent px-4" disabled={saving}>
                  {saving ? "Saving..." : "Save changes"}
                </button>
                <button
                  type="button"
                  className="btn btn-outline-dark rounded-pill px-4"
                  onClick={handleReset}
                  disabled={saving}
                >
                  Reset
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
