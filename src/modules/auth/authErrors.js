export function formatAuthError(err, context = "auth") {
  const isOffline = typeof navigator !== "undefined" && navigator.onLine === false;
  const isNetworkFailure =
    isOffline ||
    !err ||
    (!err.status &&
      (err.name === "TypeError" || /fetch|network/i.test(err.message || "")));

  if (isNetworkFailure) {
    return "Cannot reach the server. Check your internet connection and try again.";
  }

  if (err.status >= 500) {
    return "Something went wrong on the server. Please try again in a moment.";
  }

  if (err.status === 429) {
    return err.message && err.message !== "Request failed"
      ? err.message
      : "Too many attempts. Please wait a few minutes and try again.";
  }

  if (context === "login") {
    if (err.status === 401) {
      return "Email or password is incorrect";
    }
    if (err.status === 400) {
      return "Please enter a valid email address and password.";
    }
  }

  if (context === "signup") {
    if (err.status === 409) {
      return err.message && err.message !== "Request failed"
        ? err.message
        : "Unable to create account with this email";
    }
    if (err.status === 400) {
      return (
        err.details?.[0]?.message ||
        (err.message && err.message !== "Request failed"
          ? err.message
          : "Please check your details and try again.")
      );
    }
  }

  if (context === "profile") {
    if (err.status === 401) {
      return "Your session has expired. Please log in again.";
    }
    if (err.status === 400 || err.status === 413) {
      return (
        err.details?.[0]?.message ||
        (err.message && err.message !== "Request failed"
          ? err.message
          : "Please check your profile details and image file.")
      );
    }
  }

  if (context === "deleteAccount") {
    if (err.status === 401) {
      return "Password is incorrect. Please check your password and try again.";
    }
    if (err.status === 400) {
      return (
        err.details?.[0]?.message ||
        (err.message && err.message !== "Request failed"
          ? err.message
          : "Please enter your password and type DELETE to confirm.")
      );
    }
  }

  if (err.message && err.message !== "Request failed") {
    return err.message;
  }

  return "Something went wrong. Please try again.";
}
