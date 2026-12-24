import { Redirect, useLocalSearchParams } from 'expo-router';

import { StepDevices } from '@/components/feature/onboarding/StepDevices';
import { StepGoal } from '@/components/feature/onboarding/StepGoal';
import { StepLevel } from '@/components/feature/onboarding/StepLevel';
import { StepPeople } from '@/components/feature/onboarding/StepPeople';
import { StepPlace } from '@/components/feature/onboarding/StepPlace';
import { StepSports } from '@/components/feature/onboarding/StepSports';
import { useSession } from '@/store/session';

const steps = [StepSports, StepLevel, StepPlace, StepGoal, StepDevices, StepPeople];

export default function OnboardingScreen() {
  const signedIn = useSession((s) => s.userId !== null);
  const { step } = useLocalSearchParams<{ step: string }>();
  const Step = steps[Number(step) - 1];
  if (!signedIn) return <Redirect href="/welcome" />;
  return Step ? <Step /> : <Redirect href="/onboarding/1" />;
}
