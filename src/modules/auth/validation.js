const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

export function validateProfileForm({ name, avatarUrl, initialAvatarUrl = "" }) {
  const errors = {};
  const trimmedName = name.trim();
  const trimmedAvatar = avatarUrl.trim();

  if (!trimmedName) {
    errors.name = "Name is required";
  } else if (trimmedName.length < 2 || trimmedName.length > 80) {
    errors.name = "Name must be between 2 and 80 characters";
  }

  if (trimmedAvatar && trimmedAvatar !== initialAvatarUrl) {
    if (trimmedAvatar.length > 2000) {
      errors.avatarUrl = "Avatar URL must be 2000 characters or fewer";
    } else {
      try {
        const parsed = new URL(trimmedAvatar);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          errors.avatarUrl = "Avatar URL must start with http:// or https://";
        }
      } catch {
        errors.avatarUrl = "Enter a valid http:// or https:// image URL";
      }
    }
  }

  return errors;
}
