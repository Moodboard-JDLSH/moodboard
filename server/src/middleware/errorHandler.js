export class AppError extends Error {
  constructor(statusCode, message, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function notFoundHandler(_req, _res, next) {
  next(new AppError(404, "Resource not found"));
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    const payload = { error: err.message };
    if (err.details) {
      payload.details = err.details;
    }
    return res.status(err.statusCode).json(payload);
  }

  if (err?.name === "ZodError") {
    return res.status(400).json({
      error: "Validation failed",
      details: err.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  if (err?.name === "ValidationError") {
    return res.status(400).json({
      error: "Validation failed",
      details: Object.values(err.errors).map((e) => ({
        path: e.path,
        message: e.message,
      })),
    });
  }

  if (err?.name === "CastError") {
    return res.status(400).json({ error: "Invalid identifier" });
  }

  if (err?.code === 11000) {
    return res.status(409).json({ error: "Resource already exists" });
  }

  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Malformed JSON payload" });
  }

  if (process.env.NODE_ENV !== "production") {
    console.error(err?.message || "Unhandled server error");
  }

  return res.status(500).json({ error: "Internal server error" });
}
