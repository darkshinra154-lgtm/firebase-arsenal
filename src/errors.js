export class FirebaseArsenalError extends Error {
  constructor(message, options = {}) {
    super(message, options);
    this.name = 'FirebaseArsenalError';
    this.status = options.status ?? null;
    this.code = options.code ?? null;
    this.details = options.details ?? null;
  }
}

export function explainGoogleError(payload, status) {
  const apiError = payload?.error;
  const message = apiError?.message || payload?.message || `Google API request failed (${status}).`;
  const reason = apiError?.status || apiError?.errors?.[0]?.reason;
  return new FirebaseArsenalError(reason ? `${message} [${reason}]` : message, {
    status,
    code: reason ?? apiError?.code ?? null,
    details: payload
  });
}
