import { services } from '@/services';
import { ServiceError } from '@/services/errors';

const told = new Set<string>();

/** The kind of error and where in the code it was. The text of it may carry names, so it never goes. */
export function describeError(error: unknown): string {
  if (error instanceof ServiceError) return `ServiceError ${error.code}`;
  if (!(error instanceof Error)) return 'unknown';
  const name = /^[A-Za-z]{1,40}$/.test(error.name) ? error.name : 'Error';
  const place = error.stack?.match(/:(\d{1,7}):(\d{1,7})\)?(?:\n|$)/);
  return place ? `${name} ${place[1]}:${place[2]}` : name;
}

/** `["(app)", "profile", "[id]"]` is "/profile/[id]": the screen, without whose it was. */
export const screenOf = (segments: readonly string[]) =>
  `/${segments.filter((part) => !part.startsWith('(')).join('/')}`;

/** Tells the team that something broke. Once each time the app opens. */
export function reportError(error: unknown, segments: readonly string[]) {
  const message = describeError(error);
  if (told.has(message)) return;
  told.add(message);
  // Failing to tell is not one more failure for the person.
  void services.user.reportError(screenOf(segments), message).catch(() => undefined);
}
