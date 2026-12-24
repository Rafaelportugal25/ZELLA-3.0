import { useRef } from 'react';

/** Runs an action once per `ms`, so the second tap of a double tap does not repeat or undo it. */
export function useOnce(ms: number) {
  const last = useRef(0);
  return (action: () => void) => {
    const now = Date.now();
    if (now - last.current < ms) return;
    last.current = now;
    action();
  };
}
