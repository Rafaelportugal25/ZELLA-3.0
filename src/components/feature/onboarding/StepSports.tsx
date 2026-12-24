import { Check } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Photo, PhotoShade, PressableScale, Text } from '@/components/ui';
import { photoSeed } from '@/data/photos';
import { sportList, type Sport } from '@/data/sports';
import { useUpdateProfile } from '@/hooks/queries';
import { copy } from '@/lib/copy';
import { useOnboarding } from '@/store/onboarding';
import { radius, space, ThemeScope, useTheme } from '@/theme';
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
  sport: { id, name, icon: Icon },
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
        { backgroundColor: colors.surface, borderColor: selected ? colors.blue : 'transparent' },
      ]}
    >
      <Photo seed={photoSeed(PICTURES[id])} bw />
      <PhotoShade />
      <ThemeScope scheme="dark">
        <SportName name={name} icon={Icon} main={main} />
      </ThemeScope>
      {selected ? (
        <View style={[styles.check, { backgroundColor: colors.blue }]}>
          <Check size={14} color={colors.onBlue} strokeWidth={3} />
        </View>
      ) : null}
    </PressableScale>
  );
}

/** Read inside the dark scope: it sits on a photo. */
function SportName({ name, icon: Icon, main }: Pick<Sport, 'name' | 'icon'> & { main: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={styles.name}>
      <Icon size={18} strokeWidth={2} color={colors.ink} />
      <View style={styles.shrink}>
        <Text variant="headline" style={styles.label}>
          {name}
        </Text>
        {main ? <Text variant="callout">{t.main}</Text> : null}
      </View>
    </View>
  );
}

const PICTURES: Record<SportId, string> = {
  run: 'run-01',
  cycling: 'bike-03',
  hyrox: 'sled',
  crossfit: 'pullup-02',
  triathlon: 'swim-open',
  swim: 'swim-pool',
  strength: 'back-squat',
  padel: 'padel-02',
  beach_tennis: 'beach-01',
  tennis: 'tennis-03',
  soccer: 'soccer-04',
  yoga: 'yoga-04',
};

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: {
    flexBasis: '45%',
    flexGrow: 1,
    height: 108,
    justifyContent: 'flex-end',
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 2,
    overflow: 'hidden',
  },
  check: {
    position: 'absolute',
    top: space.sm,
    right: space.sm,
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  shrink: { flexShrink: 1 },
  label: { fontSize: 15, lineHeight: 20 },
});
