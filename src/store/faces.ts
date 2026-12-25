import { create } from 'zustand';

/** Person id → their picture, as the server last told. Lives only in memory. */
export const useFaces = create<Record<string, string | null>>(() => ({}));

/** Finds the people inside any answer of the server, so avatars never have to ask for them. */
export function rememberFaces(answer: unknown) {
  const found: Record<string, string | null> = {};
  const known = useFaces.getState();
  const walk = (value: unknown) => {
    if (typeof value !== 'object' || value === null) return;
    if (Array.isArray(value)) return value.forEach(walk);
    const { id, handle, photo } = value as { id?: unknown; handle?: unknown; photo?: unknown };
    // Only people have a handle.
    if (typeof id === 'string' && typeof handle === 'string') {
      const now = typeof photo === 'string' ? photo : null;
      if (known[id] !== now) found[id] = now;
    }
    Object.values(value).forEach(walk);
  };
  walk(answer);
  if (Object.keys(found).length > 0) useFaces.setState(found);
}
export const forgetFaces = () => useFaces.setState({}, true);
