import { LinearGradient } from 'expo-linear-gradient';
import { Check, Search } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Chip, PressableScale, Photo, Text, TextField } from '@/components/ui';
import { photoSeed } from '@/data/photos';
import { cities } from '@/data/places';
import { useUpdateProfile } from '@/hooks/queries';
import { copy } from '@/lib/copy';
import { plain } from '@/lib/text';
import { useOnboarding } from '@/store/onboarding';
import { gradients, radius, space, ThemeScope, useTheme, scrimStops } from '@/theme';
import { TrainingTime, type CityId } from '@/types/models';

import { StepLayout, useNextStep } from './StepLayout';

const t = copy.onboarding.place;

export function StepPlace() {
  const { city, neighborhood, times } = useOnboarding();
  const { mutate: updateProfile } = useUpdateProfile();
  const next = useNextStep(3);
  const [query, setQuery] = useState('');

  const matches = city
    ? cities[city].neighborhoods.filter((name) => plain(name).includes(plain(query)))
    : [];

  return (
    <StepLayout
      step={3}
      title={t.title}
      text={t.text}
      canContinue={Boolean(city && neighborhood && times.length > 0)}
      onNext={() => {
        if (city && neighborhood) updateProfile({ city, neighborhood, times });
        next();
      }}
    >
      <View role="radiogroup" aria-label={t.title} style={styles.cities}>
        {(['rj', 'sp'] as const).map((id) => (
          <CityCard
            key={id}
            id={id}
            selected={city === id}
            onPress={() => {
              if (id === city) return;
              setQuery('');
              useOnboarding.setState({ city: id, neighborhood: null, goal: null });
            }}
          />
        ))}
      </View>

      {city ? (
        <View style={styles.section}>
          <TextField
            label={t.neighborhood}
            icon={Search}
            placeholder={t.search}
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
            testID="neighborhood-search"
          />
          {matches.length > 0 ? (
            <View style={styles.wrap}>
              {matches.map((name) => (
                <Chip
                  key={name}
                  label={name}
                  selected={neighborhood === name}
                  onPress={() => useOnboarding.setState({ neighborhood: name })}
                />
              ))}
            </View>
          ) : (
            <Text color="muted">{t.noMatch}</Text>
          )}
        </View>
      ) : null}

      <View style={styles.section}>
        <Text variant="headline">{t.times}</Text>
        <View style={styles.wrap}>
          {TrainingTime.options.map((time) => (
            <Chip
              key={time}
              label={t.timeOptions[time]}
              selected={times.includes(time)}
              onPress={() =>
                useOnboarding.setState({
                  times: times.includes(time)
                    ? times.filter((other) => other !== time)
                    : [...times, time],
                })
              }
            />
          ))}
        </View>
      </View>
    </StepLayout>
  );
}

function CityCard({
  id,
  selected,
  onPress,
}: {
  id: CityId;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      testID={`city-${id}`}
      accessibilityRole="radio"
      accessibilityLabel={cities[id].name}
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      style={[styles.city, { borderColor: selected ? colors.blue : colors.line }]}
    >
      <Photo seed={photoSeed(id === 'rj' ? 'rio-city' : 'sp-city')} />
      <LinearGradient
        colors={gradients.photoScrim}
        locations={scrimStops}
        style={StyleSheet.absoluteFill}
      />
      {selected ? (
        <View style={[styles.mark, { backgroundColor: colors.blue }]}>
          <Check size={14} color={colors.onBlue} strokeWidth={3} />
        </View>
      ) : null}
      <ThemeScope scheme="dark">
        <Text variant="headline">{cities[id].name}</Text>
      </ThemeScope>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  cities: { flexDirection: 'row', gap: space.md },
  city: {
    flex: 1,
    height: 124,
    padding: space.md,
    justifyContent: 'flex-end',
    borderRadius: radius.lg,
    borderWidth: 2,
    overflow: 'hidden',
  },
  mark: {
    position: 'absolute',
    top: space.md,
    right: space.md,
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { gap: space.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
