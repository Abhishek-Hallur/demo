import multer from 'multer';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { ApiError } from '../utils/ApiError.js';

export function notFoundHandler(req, _res, next) {
  next(new ApiError(404, 'NOT_FOUND', `Route not found: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let code = err.code || 'INTERNAL_ERROR';
  let message = err.message || 'An unexpected error occurred';
  let fields = err.fields && typeof err.fields === 'object' ? err.fields : {};

  if (err instanceof multer.MulterError) {
    statusCode = 400;
    code = 'UPLOAD_ERROR';
    message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Uploaded file exceeds the 2MB limit'
        : 'File upload failed';
    fields = { file: [message] };
  } else if (err?.name === 'ValidationError' && err.errors) {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Database validation failed';
    fields = {};
    for (const [key, val] of Object.entries(err.errors)) {
      fields[key] = [val.message];
    }
  } else if (err?.name === 'CastError') {
    statusCode = 400;
    code = 'INVALID_ID';
    message = `Invalid ${err.path || 'identifier'}`;
    fields = { [err.path || 'id']: [message] };
  } else if (err?.code === 11000) {
    statusCode = 409;
    code = 'DUPLICATE_VALUE';
    const dupKeys = Object.keys(err.keyPattern || err.keyValue || {});
    message = dupKeys.length
      ? `${dupKeys.join(', ')} already exists`
      : 'A record with these unique details already exists';
    fields = {};
    for (const key of dupKeys) {
      fields[key] = [`This ${key} is already in use`];
    }
  }

  if (statusCode >= 500) {
    logger.error({ err, path: req.originalUrl, method: req.method }, 'Unhandled server error');
    if (env.isProd) {
      message = 'An unexpected server error occurred';
    }
  }

  return res.status(statusCode).json({
    error: {
      code,
      message,
      fields
    }
  });
}
