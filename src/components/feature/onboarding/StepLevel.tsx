import { Flag, Rocket, Sprout, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { OptionCard } from '@/components/ui';
import { useUpdateProfile } from '@/hooks/queries';
import { copy } from '@/lib/copy';
import { useOnboarding } from '@/store/onboarding';
import { space } from '@/theme';
import type { Level } from '@/types/models';

import { StepLayout, useNextStep } from './StepLayout';

const t = copy.onboarding.level;
const options: [Level, LucideIcon][] = [
  ['beginner', Sprout],
  ['intermediate', Flag],
  ['advanced', Rocket],
];

export function StepLevel() {
  const level = useOnboarding((s) => s.level);
  const { mutate: updateProfile } = useUpdateProfile();
  const next = useNextStep(2);
  return (
    <StepLayout
      step={2}
      title={t.title}
      text={t.text}
      canContinue={level !== null}
      onNext={() => {
        if (level) updateProfile({ level });
        next();
      }}
    >
      <View role="radiogroup" aria-label={t.title} style={styles.list}>
        {options.map(([value, icon]) => (
          <OptionCard
            key={value}
            {...t.options[value]}
            icon={icon}
            selected={level === value}
            testID={`level-${value}`}
            onPress={() => useOnboarding.setState({ level: value })}
          />
        ))}
      </View>
    </StepLayout>
  );
}

const styles = StyleSheet.create({ list: { gap: space.md } });
