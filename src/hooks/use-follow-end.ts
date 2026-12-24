import { useRef } from 'react';
import type { ScrollViewInstance } from 'react-native';

/** The content may grow in steps after something new arrives. */
const SETTLE_MS = 600;

/**
 * Keeps a conversation at its end: opens there and slides to each new thing. `latest` names the
 * last one, so that opening the reactions of an old message does not move the screen.
 */
export function useFollowEnd(latest: string) {
  const scroller = useRef<ScrollViewInstance>(null);
  const followed = useRef<{ latest: string; at: number }>(null);
  const follow = () => {
    const isFirst = followed.current === null;
    if (followed.current?.latest !== latest) followed.current = { latest, at: Date.now() };
    else if (Date.now() - followed.current.at > SETTLE_MS) return;
    scroller.current?.scrollToEnd({ animated: !isFirst });
  };
  return { scroller, follow };
}
