import type { CityId, Goal, Level, SportId, TrainingTime } from '@/types/models';

import { createPersisted } from './persisted';

export const ONBOARDING_STEPS = 6;

/** Answers so far, so that closing the app halfway does not lose them. */
interface OnboardingState {
  /** Step to resume from. */
  step: number;
  sports: SportId[];
  level: Level | null;
  city: CityId | null;
  neighborhood: string | null;
  times: TrainingTime[];
  goal: Goal | null;
}

export const useOnboarding = createPersisted<OnboardingState>('onboarding', {
  step: 1,
  sports: [],
  level: null,
  city: null,
  neighborhood: null,
  times: [],
  goal: null,
});
