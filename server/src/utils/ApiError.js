export class ApiError extends Error {
  constructor(statusCode, code, message, fields = {}) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.fields = fields;
    this.name = 'ApiError';
  }
}

export function sendSuccess(res, data, statusCode = 200, meta = undefined) {
  const payload = meta ? { data, meta } : { data };
  return res.status(statusCode).json(payload);
}
