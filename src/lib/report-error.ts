import { services } from '@/services';

const told = new Set<string>();

/** Tells the team that something broke: what and where, never who. Once each time the app opens. */
export function reportError(error: unknown, screen: string) {
  const message = error instanceof Error ? `${error.name}: ${error.message}` : 'unknown';
  if (told.has(message)) return;
  told.add(message);
  // Failing to tell is not one more failure for the person.
  void services.user.reportError(screen, message).catch(() => undefined);
}
