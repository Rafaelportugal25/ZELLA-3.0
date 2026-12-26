import { useIsReal } from '@/hooks/use-auth';
import { copy } from '@/lib/copy';

import { DeviceList } from '../DeviceList';
import { StepLayout, useNextStep } from './StepLayout';

const t = copy.onboarding.devices;

export function StepDevices() {
  const next = useNextStep(5);
  const isReal = useIsReal();
  return (
    <StepLayout
      step={5}
      title={t.title}
      text={`${t.text} ${isReal ? t.real : t.demo}`}
      onSkip={next}
      onNext={next}
    >
      <DeviceList isFirstRun />
    </StepLayout>
  );
}
