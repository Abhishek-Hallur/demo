import { ApiError } from '../utils/ApiError.js';

function formatZodIssues(issues) {
  const fields = {};
  for (const issue of issues) {
    const key = issue.path.length > 0 ? issue.path.join('.') : '_root';
    if (!fields[key]) fields[key] = [];
    fields[key].push(issue.message);
  }
  return fields;
}

export function validate({ body, query, params } = {}) {
  return (req, _res, next) => {
    const errors = {};

    if (params) {
      const result = params.safeParse(req.params);
      if (!result.success) {
        Object.assign(errors, formatZodIssues(result.error.issues));
      } else {
        req.params = result.data;
      }
    }

    if (query) {
      const result = query.safeParse(req.query);
      if (!result.success) {
        Object.assign(errors, formatZodIssues(result.error.issues));
      } else {
        req.query = result.data;
      }
    }

    if (body) {
      const result = body.safeParse(req.body);
      if (!result.success) {
        Object.assign(errors, formatZodIssues(result.error.issues));
      } else {
        req.body = result.data;
      }
    }

    if (Object.keys(errors).length > 0) {
      return next(new ApiError(400, 'VALIDATION_ERROR', 'Validation failed', errors));
    }

    return next();
  };
}
