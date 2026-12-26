import { useEffect, useState } from 'react';
import { create } from 'zustand';

import { sports } from '@/data/sports';
import { useIsReal } from '@/hooks/use-auth';
import { follow, type Follower } from '@/lib/follow';
import { live, useLive } from '@/store/live';

export type TrackingState = 'off' | 'searching' | 'on' | 'denied';

const useDenied = create<{ isDenied: boolean }>(() => ({ isDenied: false }));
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
  const isDenied = useDenied((s) => s.isDenied);
  const seenAt = useLive((s) => s.session?.seenAt);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!isOn) return;
    const timer = setInterval(() => setNow(Date.now()), 2000);
    return () => clearInterval(timer);
  }, [isOn]);
  if (!isOn) return 'off';
  if (isDenied) return 'denied';
  return seenAt !== undefined && now - seenAt < LOST_MS ? 'on' : 'searching';
}

/** Follows the workout by GPS while it runs, on any screen. Real accounts only. */
export function useTracking() {
  const on = useIsTracking();
  useEffect(() => {
    if (!on) return;
    let isOver = false;
    let follower: Follower | null = null;
    follow().then(
      (started) => {
        if (isOver) return started?.stop();
        useDenied.setState({ isDenied: started === null });
        follower = started;
        // The app was closed in the middle: what is missing is not a straight line.
        if (started && !started.wasOn) live.interrupted();
      },
      () => {
        if (!isOver) useDenied.setState({ isDenied: true });
      },
    );
    return () => {
      isOver = true;
      follower?.stop();
    };
  }, [on]);
}
