import { createPersisted } from './persisted';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Who said to be under age does not get in by trying another date right after. */
export const useAgeGate = createPersisted<{ closedAt: number | null }>('age-gate', {
  closedAt: null,
});
export const closeAgeGate = () => useAgeGate.setState({ closedAt: Date.now() });
export const isAgeGateClosed = () => {
  const { closedAt } = useAgeGate.getState();
  return closedAt !== null && Date.now() - closedAt < DAY_MS;
};
