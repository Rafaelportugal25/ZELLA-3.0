import { copy } from '@/lib/copy';

import { DeviceList } from '../DeviceList';
import { StepLayout, useNextStep } from './StepLayout';

const t = copy.onboarding.devices;

export function StepDevices() {
  const next = useNextStep(5);
  return (
    <StepLayout step={5} title={t.title} text={t.text} onSkip={next} onNext={next}>
      <DeviceList />
    </StepLayout>
  );
}
