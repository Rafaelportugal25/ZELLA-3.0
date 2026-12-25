import { addPoint, emptyTrack, type Track } from '@/lib/track';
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
  moved: (reading: Parameters<typeof addPoint>[1]) =>
    change((s) => ({ ...s, track: addPoint(s.track ?? emptyTrack, reading, s.sport) })),
  discard: () => useLive.setState({ session: null }),
};
