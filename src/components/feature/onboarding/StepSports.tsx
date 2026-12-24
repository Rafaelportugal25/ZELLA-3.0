import { StyleSheet, View } from 'react-native';

import { PressableScale, Text } from '@/components/ui';
import { sportList, type Sport } from '@/data/sports';
import { useUpdateProfile } from '@/hooks/queries';
import { copy } from '@/lib/copy';
import { useOnboarding } from '@/store/onboarding';
import { radius, space, useTheme } from '@/theme';
import type { SportId } from '@/types/models';

import { StepLayout, useNextStep } from './StepLayout';

const t = copy.onboarding.sports;

export function StepSports() {
  const sports = useOnboarding((s) => s.sports);
  const { mutate: updateProfile } = useUpdateProfile();
  const next = useNextStep(1);

  const toggle = (id: SportId) =>
    useOnboarding.setState({
      sports: sports.includes(id) ? sports.filter((s) => s !== id) : [...sports, id],
    });

  return (
    <StepLayout
      step={1}
      title={t.title}
      text={t.text}
      canContinue={sports.length > 0}
      onNext={() => {
        updateProfile({ sports });
        next();
      }}
    >
      <View style={styles.grid}>
        {sportList.map((sport) => (
          <SportTile
            key={sport.id}
            sport={sport}
            selected={sports.includes(sport.id)}
            main={sports[0] === sport.id}
            onPress={() => toggle(sport.id)}
          />
        ))}
      </View>
    </StepLayout>
  );
}

function SportTile({
  sport: { id, name, icon: Icon, color },
  selected,
  main,
  onPress,
}: {
  sport: Sport;
  selected: boolean;
  main: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      testID={`sport-${id}`}
      accessibilityRole="checkbox"
      accessibilityLabel={main ? `${name}, ${t.main}` : name}
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      style={[
        styles.tile,
        {
          backgroundColor: selected ? colors.solid : colors.surface,
          borderColor: selected ? colors.solid : colors.line,
        },
      ]}
    >
      <Icon size={22} strokeWidth={1.75} color={selected ? colors.onSolid : color} />
      <View style={styles.name}>
        <Text variant="h3" color={selected ? 'onSolid' : 'ink'} style={styles.label}>
          {name}
        </Text>
        {main ? (
          <Text variant="caption" color="onSolid">
            {t.main}
          </Text>
        ) : null}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: {
    flexBasis: '45%',
    flexGrow: 1,
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1.5,
  },
  name: { flexShrink: 1 },
  label: { fontSize: 15, lineHeight: 20 },
});
