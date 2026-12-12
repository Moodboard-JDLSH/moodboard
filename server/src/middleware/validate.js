import { AppError } from "./errorHandler.js";

function formatIssues(issues) {
  return issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message,
  }));
}

export function validate(schemas) {
  return (req, _res, next) => {
    const validated = {};

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        return next(
          new AppError(
            400,
            "Invalid route parameters",
            formatIssues(result.error.issues),
          ),
        );
      }
      validated.params = result.data;
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        return next(
          new AppError(
            400,
            "Invalid query parameters",
            formatIssues(result.error.issues),
          ),
        );
      }
      validated.query = result.data;
    }

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        return next(
          new AppError(400, "Invalid request body", formatIssues(result.error.issues)),
        );
      }
      validated.body = result.data;
      req.body = result.data;
    }

    req.validated = validated;
    return next();
  };
}
