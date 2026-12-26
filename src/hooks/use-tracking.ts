import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { create } from 'zustand';

import { sports } from '@/data/sports';
import { useIsReal } from '@/hooks/use-auth';
import { follow, type Follower, type FollowProblem } from '@/lib/follow';
import { live, useLive } from '@/store/live';

export type TrackingState = 'off' | 'searching' | 'on' | FollowProblem;

const useProblem = create<{ problem: FollowProblem | null }>(() => ({ problem: null }));
/** With no reading for this long, the phone lost the sky. */
const LOST_MS = 20_000;

function useIsTracking() {
  const isReal = useIsReal();
  const running = useLive((s) => s.session !== null && s.session.runningSince !== null);
  const sport = useLive((s) => s.session?.sport);
  return isReal && running && sport !== undefined && sports[sport].hasRoute;
}

export function useTrackingState(): TrackingState {
  const isOn = useIsTracking();
  const problem = useProblem((s) => s.problem);
  const seenAt = useLive((s) => s.session?.seenAt);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!isOn) return;
    const timer = setInterval(() => setNow(Date.now()), 2000);
    return () => clearInterval(timer);
  }, [isOn]);
  if (!isOn) return 'off';
  if (problem) return problem;
  return seenAt !== undefined && now - seenAt < LOST_MS ? 'on' : 'searching';
}

/** Follows the workout by GPS while it runs, on any screen. Real accounts only. */
export function useTracking() {
  const on = useIsTracking();
  const isStuck = useProblem((s) => s.problem !== null);
  const [attempt, setAttempt] = useState(0);
  // The person went to the settings of the phone and came back.
  useEffect(() => {
    if (!on || !isStuck) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setAttempt((n) => n + 1);
    });
    return () => subscription.remove();
  }, [on, isStuck]);
  useEffect(() => {
    if (!on) return;
    let isOver = false;
    let follower: Follower | null = null;
    const stop = (one: Follower | null) => {
      // Android takes the screens down when the app is swiped away. The workout goes on.
      if (Platform.OS === 'web' || !live.isRunning()) one?.stop();
    };
    follow().then(
      (started) => {
        const problem = typeof started === 'string' ? started : null;
        const one = typeof started === 'string' ? null : started;
        if (isOver) return stop(one);
        useProblem.setState({ problem });
        follower = one;
        // The app was closed in the middle: what is missing is not a straight line.
        if (one && !one.wasOn) live.interrupted();
      },
      () => {
        if (!isOver) useProblem.setState({ problem: 'denied' });
      },
    );
    return () => {
      isOver = true;
      stop(follower);
    };
  }, [on, attempt]);
}
