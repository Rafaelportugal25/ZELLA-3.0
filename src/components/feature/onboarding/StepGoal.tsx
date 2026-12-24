import { Calendar } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { OptionCard, Skeleton, Text, TextField } from '@/components/ui';
import { photoSeed } from '@/data/photos';
import { useEvents, useUpdateProfile } from '@/hooks/queries';
import { copy } from '@/lib/copy';
import { formatDay, maskDate, parseFutureDate } from '@/lib/dates';
import { useOnboarding } from '@/store/onboarding';
import { radius, space } from '@/theme';
import type { Goal, GoalKind } from '@/types/models';

import { LoadError } from '../LoadError';
import { StepLayout, useNextStep } from './StepLayout';

const t = copy.onboarding.goal;
const options: [kind: GoalKind, photo: string][] = [
  ['faster_stronger', 'barbell-02'],
  ['race', 'run-02'],
  ['consistency', 'yoga-02'],
  ['lose_weight', 'box-jump'],
  ['compete', 'run-06'],
  ['meet_people', 'yoga-03'],
];

const setGoal = (goal: Goal) => useOnboarding.setState({ goal });

export function StepGoal() {
  const goal = useOnboarding((s) => s.goal);
  const { mutate: updateProfile } = useUpdateProfile();
  const next = useNextStep(4);
  const isComplete = goal !== null && (goal.kind !== 'race' || Boolean(goal.eventId ?? goal.date));

  return (
    <StepLayout
      step={4}
      title={t.title}
      text={t.text}
      canContinue={isComplete}
      onSkip={next}
      onNext={() => {
        if (goal) updateProfile({ goal });
        next();
      }}
    >
      <View role="radiogroup" aria-label={t.title} style={styles.list}>
        {options.map(([kind, photo]) => (
          <View key={kind} style={styles.list}>
            <OptionCard
              title={t.options[kind]}
              photo={photoSeed(photo)}
              selected={goal?.kind === kind}
              testID={`goal-${kind}`}
              onPress={() => {
                if (goal?.kind !== kind) setGoal({ kind });
              }}
            />
            {kind === 'race' && goal?.kind === 'race' ? <RacePicker goal={goal} /> : null}
          </View>
        ))}
      </View>
    </StepLayout>
  );
}

const MAX_RACES = 5;

function RacePicker({ goal }: { goal: Goal }) {
  const city = useOnboarding((s) => s.city);
  const sports = useOnboarding((s) => s.sports);
  const events = useEvents(city ? { city } : {});
  const [date, setDate] = useState('');

  // Paid events of the person's sports are the races; free ones are group workouts.
  const races = events.data
    ?.filter((e) => e.lots.some((lot) => lot.price > 0))
    .filter((e) => sports.length === 0 || sports.includes(e.sport))
    .slice(0, MAX_RACES);
  const invalid = date.length === 10 && !parseFutureDate(date);

  return (
    <View style={styles.races} testID="race-picker">
      <Text variant="headline">{t.whichRace}</Text>
      {events.isError ? (
        <LoadError onRetry={() => events.refetch()} />
      ) : !races ? (
        [1, 2, 3].map((i) => <Skeleton key={i} height={66} round={radius.lg} />)
      ) : races.length === 0 ? (
        <Text color="muted">{t.noEvents}</Text>
      ) : (
        races.map((event) => (
          <OptionCard
            key={event.id}
            title={event.name}
            text={`${formatDay(event.startsAt)} · ${event.neighborhood}`}
            selected={goal.eventId === event.id}
            testID={`race-${event.id}`}
            onPress={() => {
              setDate('');
              setGoal({ kind: 'race', eventId: event.id });
            }}
          />
        ))
      )}
      <TextField
        label={t.date}
        icon={Calendar}
        placeholder={goal.date ? formatDay(goal.date) : t.datePlaceholder}
        value={date}
        inputMode="numeric"
        maxLength={10}
        error={invalid ? t.dateError : undefined}
        testID="race-date"
        onChangeText={(text) => {
          const masked = maskDate(text);
          setDate(masked);
          setGoal({ kind: 'race', date: parseFutureDate(masked)?.toISOString() });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.md },
  races: { gap: space.md, paddingLeft: space.lg, paddingBottom: space.md },
});
