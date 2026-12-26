import { addPoint, emptyTrack, isPrecise, type Reading, type Track } from '@/lib/track';
import type { SportId } from '@/types/models';

import { createPersisted } from './persisted';

export interface LiveSession {
  sport: SportId;
  title?: string;
  /** Makes the simulated distance and heart rate the same after a reload. */
  seed: string;
  startedAt: string;
  /** Time counted before the last pause. */
  countedMs: number;
  /** Null while paused. */
  runningSince: number | null;
  /** What the GPS saw. Only in real accounts. */
  track?: Track;
  /** When the GPS last gave a good position. */
  seenAt?: number;
}

/** The workout being recorded. It keeps counting with the screen, or the app, closed. */
export const useLive = createPersisted<{ session: LiveSession | null }>('live', { session: null });

export const elapsedMs = ({ countedMs, runningSince }: LiveSession, now: number) =>
  countedMs + (runningSince === null ? 0 : Math.max(0, now - runningSince));

const change = (update: (session: LiveSession) => LiveSession) =>
  useLive.setState(({ session }) => ({ session: session && update(session) }));

export const live = {
  start: (sport: SportId, title?: string) => {
    const now = Date.now();
    useLive.setState({
      session: {
        sport,
        title,
        seed: String(now),
        startedAt: new Date(now).toISOString(),
        countedMs: 0,
        runningSince: now,
      },
    });
  },
  pause: () => change((s) => ({ ...s, countedMs: elapsedMs(s, Date.now()), runningSince: null })),
  resume: () =>
    change((s) => ({
      ...s,
      runningSince: s.runningSince ?? Date.now(),
      track: s.track && { ...s.track, broken: true },
    })),
  /** The next point does not connect to the last one. */
  interrupted: () => change((s) => ({ ...s, track: s.track && { ...s.track, broken: true } })),
  /** `at` is when the phone was there: with the screen off, readings arrive late and together. */
  moved: ({ at, ...reading }: Omit<Reading, 'sec'> & { at: number }) =>
    change((s) => {
      // Of before the start, or of a pause.
      if (s.runningSince === null || at < s.runningSince) return s;
      const isGood = isPrecise(reading.accuracyM);
      return {
        ...s,
        seenAt: isGood ? at : s.seenAt,
        track: addPoint(
          s.track ?? emptyTrack,
          { ...reading, sec: elapsedMs(s, at) / 1000 },
          s.sport,
        ),
      };
    }),
  isRunning: () => typeof useLive.getState().session?.runningSince === 'number',
  /** Waits for what was saved: the system may wake the app only to tell where the phone is. */
  ready: () =>
    new Promise<void>((resolve) => {
      if (useLive.persist.hasHydrated()) return resolve();
      const stop = useLive.persist.onFinishHydration(() => {
        stop();
        resolve();
      });
    }),
  discard: () => useLive.setState({ session: null }),
};
