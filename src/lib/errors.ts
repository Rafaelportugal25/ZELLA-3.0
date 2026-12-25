import { ServiceError } from '@/services/errors';

import { copy } from './copy';

/** What to tell the person about a failure. */
export const errorText = (error: unknown) =>
  copy.errors[error instanceof ServiceError ? error.code : 'unknown'];
