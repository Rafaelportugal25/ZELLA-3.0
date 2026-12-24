/**
 * On the web, lists draw their next rows when the browser is idle. While something animates, such
 * as a skeleton, that may take seconds and the feed seems to end. This gives the wait a deadline.
 * React Native Web keeps the function when it loads, so this must be imported before it.
 */
const DEADLINE_MS = 100;

if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
  const whenIdle = window.requestIdleCallback.bind(window);
  window.requestIdleCallback = (callback, options) =>
    whenIdle(callback, { timeout: DEADLINE_MS, ...options });
}

export {};
