export const ERROR_CODES = [
  'network',
  'not_found',
  'not_allowed',
  'signed_out',
  'needs_code',
  'rate_limited',
  'sold_out',
  'email_not_confirmed',
  'invalid_credentials',
  'weak_password',
  'name_reserved',
  'same_password',
  'email_taken',
  'underage',
  'link_expired',
  'invalid',
  'incomplete',
  'implausible',
  'overlap',
  'not_open',
  'requires_payment',
  'payments_off',
  'already_paid',
  'order_open',
  'too_late',
  'needs_seller',
  'has_sales',
  'consent',
  'unknown',
] as const;
export type ServiceErrorCode = (typeof ERROR_CODES)[number];

/** The only kind of failure that screens know, whoever answered: the demo or the server. */
export class ServiceError extends Error {
  constructor(readonly code: ServiceErrorCode) {
    super(code);
    this.name = 'ServiceError';
  }
}

export const isServiceError = (error: unknown, code: ServiceErrorCode) =>
  error instanceof ServiceError && error.code === code;
