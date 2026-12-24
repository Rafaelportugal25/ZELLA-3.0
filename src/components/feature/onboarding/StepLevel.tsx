import { StyleSheet, View } from 'react-native';

import { OptionCard } from '@/components/ui';
import { photoSeed } from '@/data/photos';
import { useUpdateProfile } from '@/hooks/queries';
import { copy } from '@/lib/copy';
import { useOnboarding } from '@/store/onboarding';
import { space } from '@/theme';
import type { Level } from '@/types/models';

import { StepLayout, useNextStep } from './StepLayout';

const t = copy.onboarding.level;
const options: [level: Level, photo: string][] = [
  ['beginner', 'run-05'],
  ['intermediate', 'run-03'],
  ['advanced', 'run-13'],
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
        {options.map(([value, photo]) => (
          <OptionCard
            key={value}
            {...t.options[value]}
            photo={photoSeed(photo)}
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
