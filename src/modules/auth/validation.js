const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
export const ALLOWED_AVATAR_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

export function validateLoginForm({ email, password }) {
  const errors = {};
  const trimmedEmail = email.trim();

  if (!trimmedEmail) {
    errors.email = "Email is required";
  } else if (!EMAIL_PATTERN.test(trimmedEmail) || trimmedEmail.length > 160) {
    errors.email = "Enter a valid email address";
  }

  if (!password) {
    errors.password = "Password is required";
  } else if (password.length > 128) {
    errors.password = "Password is too long";
  }

  return errors;
}

export function validateSignupForm({ name, email, password, confirmPassword }) {
  const errors = {};
  const trimmedName = name.trim();
  const trimmedEmail = email.trim();

  if (!trimmedName) {
    errors.name = "Name is required";
  } else if (trimmedName.length < 2 || trimmedName.length > 80) {
    errors.name = "Name must be between 2 and 80 characters";
  }

  if (!trimmedEmail) {
    errors.email = "Email is required";
  } else if (!EMAIL_PATTERN.test(trimmedEmail) || trimmedEmail.length > 160) {
    errors.email = "Enter a valid email address";
  }

  if (!password) {
    errors.password = "Password is required";
  } else if (password.length < 8) {
    errors.password = "Password must be at least 8 characters";
  } else if (password.length > 128) {
    errors.password = "Password must be 128 characters or fewer";
  }

  if (!confirmPassword) {
    errors.confirmPassword = "Confirm your password";
  } else if (confirmPassword !== password) {
    errors.confirmPassword = "Passwords do not match";
  }

  return errors;
}

export function validateAvatarFile(file) {
  if (!file) {
    return "";
  }
  if (!ALLOWED_AVATAR_TYPES.has(file.type)) {
    return "Profile picture must be a PNG, JPG, or WebP image";
  }
  if (file.size > MAX_AVATAR_BYTES) {
    return "Profile picture must be 2 MB or smaller";
  }
  return "";
}

export function validateProfileForm({ name, avatarFile = null }) {
  const errors = {};
  const trimmedName = name.trim();

  if (!trimmedName) {
    errors.name = "Name is required";
  } else if (trimmedName.length < 2 || trimmedName.length > 80) {
    errors.name = "Name must be between 2 and 80 characters";
  }

  const avatarError = validateAvatarFile(avatarFile);
  if (avatarError) {
    errors.avatar = avatarError;
  }

  return errors;
}

export function validateDeleteAccountForm({ password, confirmation }) {
  const errors = {};

  if (!password) {
    errors.password = "Password is required";
  } else if (password.length > 128) {
    errors.password = "Password is too long";
  }

  if (confirmation.trim() !== "DELETE") {
    errors.confirmation = "Type DELETE to confirm";
  }

  return errors;
}
