import { StyleSheet, View } from 'react-native';

import { Text, TextField } from '@/components/ui';
import { copy } from '@/lib/copy';
import { activityMetrics, metricLabel } from '@/lib/metrics';
import {
  cleanField,
  fieldsOf,
  unitOf,
  type Duration,
  type FormErrors,
  type WorkoutForm,
} from '@/lib/workout-form';
import { space, typography } from '@/theme';
import type { NewActivity } from '@/types/models';

import { Field } from './Editor';

const t = copy.workoutForm;
const PARTS = ['h', 'm', 's'] as const;

interface WorkoutFieldsProps {
  form: WorkoutForm;
  errors: FormErrors;
  /** The workout as it would be saved now, to show the pace or the speed. */
  activity: NewActivity | null;
  onChange: (changes: Partial<WorkoutForm>) => void;
}

/** Time plus the numbers that make sense for the sport. */
export function WorkoutFields({ form, errors, activity, onChange }: WorkoutFieldsProps) {
  const { sport, duration, fields } = form;
  const setDuration = (part: keyof Duration, text: string) =>
    onChange({
      duration: { ...duration, [part]: text.replace(/\D/g, '').slice(0, part === 'm' ? 3 : 2) },
    });
  const derived =
    activity &&
    activityMetrics({ ...activity, id: 'preview', userId: 'me' }).find(({ id }) =>
      ['pace', 'pace100', 'speed'].includes(id),
    );
  return (
    <View style={styles.root}>
      <Field label={t.time}>
        <View style={styles.row}>
          {PARTS.map((part) => (
            <View key={part} style={styles.third}>
              <TextField
                label={t.timeNames[part]}
                hideLabel
                suffix={t.timeUnits[part]}
                placeholder="0"
                value={duration[part]}
                inputMode="numeric"
                invalid={Boolean(errors.time)}
                testID={`time-${part}`}
                inputStyle={styles.number}
                onChangeText={(text) => setDuration(part, text)}
              />
            </View>
          ))}
        </View>
        {errors.time ? (
          <Text variant="callout" color="danger" accessibilityLiveRegion="polite">
            {errors.time}
          </Text>
        ) : null}
      </Field>
      <View style={styles.grid}>
        {fieldsOf(sport).map((id) => (
          <View key={id} style={styles.half}>
            <TextField
              label={metricLabel(id, sport)}
              suffix={unitOf(id, sport)}
              placeholder="–"
              value={fields[id] ?? ''}
              inputMode={id === 'distance' && sport !== 'swim' ? 'decimal' : 'numeric'}
              error={errors[id]}
              testID={`field-${id}`}
              inputStyle={styles.number}
              onChangeText={(text) =>
                onChange({ fields: { ...fields, [id]: cleanField(id, sport, text) } })
              }
            />
          </View>
        ))}
      </View>
      {derived ? (
        <View style={styles.derived} testID="derived">
          <Text color="muted">{derived.label}</Text>
          <Text variant="metricSm">
            {derived.value}{' '}
            <Text variant="callout" color="muted">
              {derived.unit}
            </Text>
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.lg },
  row: { flexDirection: 'row', gap: space.md },
  third: { flex: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  half: { flexBasis: '46%', flexGrow: 1 },
  number: { ...typography.metricSm, fontSize: 24, lineHeight: undefined },
  derived: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
