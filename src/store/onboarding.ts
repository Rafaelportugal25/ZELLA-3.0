import type { CityId, Goal, Level, SportId, TrainingSlot } from '@/types/models';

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
  schedule: TrainingSlot[];
  goal: Goal | null;
}

export const useOnboarding = createPersisted<OnboardingState>('onboarding', {
  step: 1,
  sports: [],
  level: null,
  city: null,
  neighborhood: null,
  schedule: [],
  goal: null,
});
