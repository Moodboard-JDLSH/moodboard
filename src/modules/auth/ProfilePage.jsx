import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../../shared/api";
import { useAuth } from "../../shared/AuthContext";
import { formatAuthError } from "./authErrors";
import PasswordInput from "./PasswordInput";
import {
  validateAvatarFile,
  validateDeleteAccountForm,
  validateProfileForm,
} from "./validation";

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
  const { user, loading, logout, refreshUser, updateProfile } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [name, setName] = useState("");
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState("");
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [showDeletePanel, setShowDeletePanel] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deleteErrors, setDeleteErrors] = useState({});
  const [deleteServerError, setDeleteServerError] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name || "");
      setAvatarFile(null);
      setRemoveAvatar(false);
      setAvatarFailed(false);
      setPreviewFailed(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }, [user]);

  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreviewUrl("");
      setPreviewFailed(false);
      return undefined;
    }
    const objectUrl = URL.createObjectURL(avatarFile);
    setAvatarPreviewUrl(objectUrl);
    setPreviewFailed(false);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [avatarFile]);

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

  function handleFileChange(event) {
    const file = event.target.files?.[0] || null;
    setSuccessMessage("");
    setServerError("");

    if (!file) {
      return;
    }

    const fileError = validateAvatarFile(file);
    if (fileError) {
      setFieldErrors((prev) => ({ ...prev, avatar: fileError }));
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      return;
    }

    setAvatarFile(file);
    setRemoveAvatar(false);
    setFieldErrors((prev) => ({ ...prev, avatar: "" }));
  }

  function handleRemoveAvatar() {
    setAvatarFile(null);
    setRemoveAvatar(Boolean(user.avatarUrl));
    setFieldErrors((prev) => ({ ...prev, avatar: "" }));
    setSuccessMessage("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleSave(event) {
    event.preventDefault();
    setServerError("");
    setSuccessMessage("");

    const errors = validateProfileForm({ name, avatarFile });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    const trimmedName = name.trim();
    const nameChanged = trimmedName !== (user.name || "");
    const avatarChanged =
      Boolean(avatarFile) || (removeAvatar && Boolean(user.avatarUrl));

    if (!nameChanged && !avatarChanged) {
      setSuccessMessage("No changes to save.");
      return;
    }

    setSaving(true);
    try {
      if (avatarFile) {
        const formData = new FormData();
        if (nameChanged) {
          formData.append("name", trimmedName);
        }
        formData.append("avatar", avatarFile);
        await updateProfile(formData);
      } else {
        const payload = {};
        if (nameChanged) {
          payload.name = trimmedName;
        }
        if (removeAvatar && user.avatarUrl) {
          payload.removeAvatar = true;
        }
        await updateProfile(payload);
      }
      setSuccessMessage("Profile updated.");
      setAvatarFailed(false);
    } catch (err) {
      setServerError(formatAuthError(err, "profile"));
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
      setServerError(formatAuthError(err, "profile"));
    } finally {
      setLoggingOut(false);
    }
  }

  function handleReset() {
    setName(user.name || "");
    setAvatarFile(null);
    setRemoveAvatar(false);
    setFieldErrors({});
    setServerError("");
    setSuccessMessage("");
    setAvatarFailed(false);
    setPreviewFailed(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handleOpenDeletePanel() {
    setShowDeletePanel(true);
    setDeletePassword("");
    setDeleteConfirmation("");
    setDeleteErrors({});
    setDeleteServerError("");
  }

  function handleCancelDelete() {
    setShowDeletePanel(false);
    setDeletePassword("");
    setDeleteConfirmation("");
    setDeleteErrors({});
    setDeleteServerError("");
  }

  async function handleDeleteAccount(event) {
    event.preventDefault();
    setDeleteServerError("");

    const errors = validateDeleteAccountForm({
      password: deletePassword,
      confirmation: deleteConfirmation,
    });
    setDeleteErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setDeleting(true);
    try {
      await apiRequest("/api/auth/me", {
        method: "DELETE",
        body: {
          password: deletePassword,
          confirmation: deleteConfirmation.trim(),
        },
      });
      try {
        await logout();
      } catch {
        await refreshUser();
      }
      navigate("/login", { replace: true });
    } catch (err) {
      setDeleteServerError(formatAuthError(err, "deleteAccount"));
    } finally {
      setDeleting(false);
    }
  }

  const showSavedAvatar = Boolean(user.avatarUrl) && !avatarFailed;
  const activePreviewSrc = avatarPreviewUrl
    ? avatarPreviewUrl
    : !removeAvatar && user.avatarUrl
      ? user.avatarUrl
      : "";
  const showPreviewImage = Boolean(activePreviewSrc) && !previewFailed;
  const canRemovePicture =
    Boolean(avatarFile) || (!removeAvatar && Boolean(user.avatarUrl));

  return (
    <section className="py-4">
      <div className="row g-4 justify-content-center">
        <div className="col-12 col-lg-4">
          <div className="surface-card p-4 h-100 d-flex flex-column">
            <div className="d-flex align-items-center gap-3 mb-4">
              {showSavedAvatar ? (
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
              <dt className="small text-body-secondary">Profile picture</dt>
              <dd className="mb-0">
                {user.avatarUrl
                  ? "Custom picture active"
                  : "No profile picture uploaded yet — using initials."}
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
                disabled={loggingOut || deleting}
              >
                {loggingOut ? "Logging out..." : "Log out"}
              </button>
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-6 d-flex flex-column gap-4">
          <div className="surface-card p-4 p-md-5">
            <h2 className="h3 mb-2">Account settings</h2>
            <p className="text-body-secondary mb-4">
              Update your display name or upload a profile picture.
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
                  disabled={saving || deleting}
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
                  Profile picture
                </label>
                <div className="avatar-upload-box p-3 mb-2">
                  <div className="d-flex flex-wrap align-items-center gap-3">
                    {showPreviewImage ? (
                      <img
                        src={activePreviewSrc}
                        alt="Profile picture preview"
                        className="avatar-badge avatar-badge-lg"
                        onError={() => setPreviewFailed(true)}
                      />
                    ) : (
                      <span
                        className="avatar-badge avatar-badge-lg"
                        aria-label="Initials avatar preview"
                      >
                        {getInitials(name || user.name)}
                      </span>
                    )}
                    <div className="flex-grow-1 min-w-0">
                      <p className="mb-2 small text-body-secondary">
                        {avatarFile
                          ? `Selected: ${avatarFile.name} (click Save changes to apply)`
                          : removeAvatar && user.avatarUrl
                            ? "Picture marked for removal (click Save changes to apply)"
                            : user.avatarUrl
                              ? "Current profile picture"
                              : "No picture uploaded"}
                      </p>
                      <div className="d-flex flex-wrap gap-2">
                        {canRemovePicture && (
                          <button
                            type="button"
                            className="btn btn-outline-dark btn-sm rounded-pill px-3"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={saving || deleting}
                          >
                            Replace
                          </button>
                        )}
                        {canRemovePicture && (
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-sm rounded-pill px-3"
                            onClick={handleRemoveAvatar}
                            disabled={saving || deleting}
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
                <input
                  ref={fileInputRef}
                  id="profile-avatar"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className={`form-control${fieldErrors.avatar ? " is-invalid" : ""}`}
                  onChange={handleFileChange}
                  aria-invalid={Boolean(fieldErrors.avatar)}
                  aria-describedby={
                    fieldErrors.avatar ? "profile-avatar-error" : "profile-avatar-help"
                  }
                  disabled={saving || deleting}
                />
                <div id="profile-avatar-help" className="form-text">
                  PNG, JPG, or WebP up to 2 MB.
                </div>
                {fieldErrors.avatar && (
                  <div id="profile-avatar-error" className="invalid-feedback">
                    {fieldErrors.avatar}
                  </div>
                )}
              </div>

              <div className="d-flex flex-wrap gap-2">
                <button
                  type="submit"
                  className="btn btn-accent px-4"
                  disabled={saving || deleting}
                >
                  {saving ? "Saving..." : "Save changes"}
                </button>
                <button
                  type="button"
                  className="btn btn-outline-dark rounded-pill px-4"
                  onClick={handleReset}
                  disabled={saving || deleting}
                >
                  Reset
                </button>
              </div>
            </form>
          </div>

          <div className="surface-card p-4 p-md-5 border-danger-subtle">
            <h2 className="h4 text-danger mb-2">Delete account</h2>
            <p className="text-body-secondary mb-3">
              Permanently delete your account, solo boards, uploaded files, comments,
              likes, and follows. Boards shared with collaborators will transfer ownership
              to a collaborator so their work stays intact.
            </p>

            {!showDeletePanel ? (
              <button
                type="button"
                className="btn btn-outline-danger rounded-pill px-4"
                onClick={handleOpenDeletePanel}
                disabled={saving || loggingOut}
              >
                Delete account
              </button>
            ) : (
              <form onSubmit={handleDeleteAccount} noValidate>
                {deleteServerError && (
                  <div className="alert alert-danger" role="alert">
                    {deleteServerError}
                  </div>
                )}

                <div className="mb-3">
                  <label
                    htmlFor="delete-account-password"
                    className="form-label fw-semibold"
                  >
                    Current password
                  </label>
                  <PasswordInput
                    id="delete-account-password"
                    value={deletePassword}
                    onChange={(e) => {
                      setDeletePassword(e.target.value);
                      if (deleteErrors.password) {
                        setDeleteErrors((prev) => ({ ...prev, password: "" }));
                      }
                    }}
                    autoComplete="current-password"
                    error={deleteErrors.password}
                    describedBy={
                      deleteErrors.password ? "delete-account-password-error" : undefined
                    }
                    disabled={deleting}
                    showLabel="Show password"
                    hideLabel="Hide password"
                    required
                  />
                  {deleteErrors.password && (
                    <div
                      id="delete-account-password-error"
                      className="invalid-feedback d-block"
                    >
                      {deleteErrors.password}
                    </div>
                  )}
                </div>

                <div className="mb-4">
                  <label
                    htmlFor="delete-account-confirmation"
                    className="form-label fw-semibold"
                  >
                    Type DELETE to confirm
                  </label>
                  <input
                    id="delete-account-confirmation"
                    type="text"
                    className={`form-control${deleteErrors.confirmation ? " is-invalid" : ""}`}
                    value={deleteConfirmation}
                    onChange={(e) => {
                      setDeleteConfirmation(e.target.value);
                      if (deleteErrors.confirmation) {
                        setDeleteErrors((prev) => ({ ...prev, confirmation: "" }));
                      }
                    }}
                    placeholder="DELETE"
                    autoComplete="off"
                    aria-invalid={Boolean(deleteErrors.confirmation)}
                    aria-describedby={
                      deleteErrors.confirmation
                        ? "delete-account-confirmation-error"
                        : undefined
                    }
                    disabled={deleting}
                    required
                  />
                  {deleteErrors.confirmation && (
                    <div
                      id="delete-account-confirmation-error"
                      className="invalid-feedback"
                    >
                      {deleteErrors.confirmation}
                    </div>
                  )}
                </div>

                <div className="d-flex flex-wrap gap-2">
                  <button
                    type="submit"
                    className="btn btn-danger rounded-pill px-4"
                    disabled={deleting}
                  >
                    {deleting ? "Deleting account..." : "Permanently delete account"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-dark rounded-pill px-4"
                    onClick={handleCancelDelete}
                    disabled={deleting}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
