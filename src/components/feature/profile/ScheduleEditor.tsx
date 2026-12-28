import { Plus, X } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Chip, IconButton, PressableScale, Text, TextField } from '@/components/ui';
import { copy } from '@/lib/copy';
import { maskTime } from '@/lib/events';
import {
  daysText,
  emptySlot,
  hasHours,
  hoursText,
  isSlot,
  MAX_SLOTS,
  PERIOD_IDS,
  PERIODS,
  periodOf,
  WEEK,
} from '@/lib/schedule';
import { layout, radius, space, useTheme } from '@/theme';
import type { TrainingSlot } from '@/types/models';

const t = copy.schedule;

interface ScheduleEditorProps {
  /** May have one that is not finished: `isSlot` tells. */
  value: TrainingSlot[];
  onChange: (value: TrainingSlot[]) => void;
}

/** Days and hours when a person trains, as many as they want. One is open at a time. */
export function ScheduleEditor({ value, onChange }: ScheduleEditorProps) {
  const slots = value.length > 0 ? value : [emptySlot()];
  const [open, setOpen] = useState(() => slots.findIndex((slot) => !isSlot(slot)));
  const set = (index: number, slot: TrainingSlot) =>
    onChange(slots.map((other, i) => (i === index ? slot : other)));
  const remove = (index: number) => {
    const rest = slots.filter((_, i) => i !== index);
    onChange(rest);
    setOpen(rest.length > 0 ? rest.findIndex((slot) => !isSlot(slot)) : 0);
  };
  return (
    <View style={styles.root} testID="schedule">
      {slots.map((slot, i) =>
        i === open || !isSlot(slot) ? (
          <Slot
            key={i}
            slot={slot}
            onChange={(next) => {
              setOpen(i);
              set(i, next);
            }}
            onRemove={slots.length > 1 ? () => remove(i) : undefined}
          />
        ) : (
          <Line key={i} slot={slot} onOpen={() => setOpen(i)} onRemove={() => remove(i)} />
        ),
      )}
      {slots.every(isSlot) && slots.length < MAX_SLOTS ? (
        <Button
          size="sm"
          variant="secondary"
          icon={Plus}
          label={t.add}
          testID="schedule-add"
          style={styles.add}
          onPress={() => {
            onChange([...slots, emptySlot()]);
            setOpen(slots.length);
          }}
        />
      ) : null}
      <Text variant="callout" color="muted">
        {t.note}
      </Text>
    </View>
  );
}

function Line({
  slot,
  onOpen,
  onRemove,
}: {
  slot: TrainingSlot;
  onOpen: () => void;
  onRemove: () => void;
}) {
  const { colors } = useTheme();
  const name = `${daysText(slot.days)}, ${hoursText(slot)}`;
  return (
    <View style={[styles.line, { borderColor: colors.line }]} testID="schedule-line">
      <PressableScale onPress={onOpen} accessibilityLabel={t.edit(name)} style={styles.what}>
        <Text variant="headline">{daysText(slot.days)}</Text>
        <Text color="muted">{hoursText(slot)}</Text>
      </PressableScale>
      <IconButton icon={X} label={t.remove(name)} onPress={onRemove} />
    </View>
  );
}

interface SlotProps {
  slot: TrainingSlot;
  onChange: (slot: TrainingSlot) => void;
  onRemove?: () => void;
}

function Slot({ slot, onChange, onRemove }: SlotProps) {
  const { colors } = useTheme();
  const { days, from, to } = slot;
  const period = periodOf(slot);
  const [isCustom, setCustom] = useState(Boolean(from || to) && !period);
  const isWrong = from.length === 5 && to.length === 5 && !hasHours(slot);
  return (
    <View style={[styles.slot, { borderColor: colors.line }]} testID="schedule-slot">
      <View style={styles.head}>
        <Text variant="callout" color="muted">
          {t.whichDays}
        </Text>
        {onRemove ? (
          <IconButton icon={X} label={t.remove(t.unfinished)} onPress={onRemove} />
        ) : null}
      </View>
      <View style={styles.days}>
        {WEEK.map((day) => {
          const isOn = days.includes(day);
          return (
            <PressableScale
              key={day}
              accessibilityRole="checkbox"
              accessibilityLabel={t.dayNames[day - 1]}
              accessibilityState={{ checked: isOn }}
              aria-checked={isOn}
              testID={`weekday-${day}`}
              style={[
                styles.day,
                {
                  backgroundColor: isOn ? colors.ink : colors.surface,
                  borderColor: isOn ? colors.ink : colors.line,
                },
              ]}
              onPress={() =>
                onChange({
                  ...slot,
                  days: isOn ? days.filter((other) => other !== day) : [...days, day].sort(),
                })
              }
            >
              <Text variant="callout" color={isOn ? 'bg' : 'ink'} maxFontSizeMultiplier={1.1}>
                {t.days[day - 1]}
              </Text>
            </PressableScale>
          );
        })}
      </View>
      <Text variant="callout" color="muted">
        {t.whichHours}
      </Text>
      <View style={styles.wrap}>
        {PERIOD_IDS.map((id) => (
          <Chip
            key={id}
            label={t.periods[id]}
            selected={!isCustom && period === id}
            testID={`period-${id}`}
            onPress={() => {
              setCustom(false);
              onChange({ ...slot, from: PERIODS[id][0], to: PERIODS[id][1] });
            }}
          />
        ))}
        <Chip
          label={t.custom}
          selected={isCustom}
          testID="period-custom"
          onPress={() => setCustom(true)}
        />
      </View>
      {isCustom ? (
        <View style={styles.hours}>
          {(['from', 'to'] as const).map((end) => (
            <View key={end} style={styles.hour}>
              <TextField
                label={t[end]}
                placeholder={t.placeholder}
                value={slot[end]}
                inputMode="numeric"
                maxLength={5}
                invalid={isWrong}
                testID={`schedule-${end}`}
                onChangeText={(text) => onChange({ ...slot, [end]: maskTime(text) })}
              />
            </View>
          ))}
        </View>
      ) : period ? (
        <Text variant="callout" color="muted">
          {hoursText(slot)}
        </Text>
      ) : null}
      {isWrong ? (
        <Text variant="callout" color="danger" accessibilityLiveRegion="polite">
          {t.wrong}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.md },
  add: { alignSelf: 'flex-start' },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingBottom: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  what: { flex: 1, minHeight: layout.minTouch, justifyContent: 'center' },
  slot: { gap: space.md, paddingBottom: space.lg, borderBottomWidth: StyleSheet.hairlineWidth },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  days: { flexDirection: 'row', gap: space.xs },
  day: {
    flex: 1,
    height: layout.minTouch,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  hours: { flexDirection: 'row', gap: space.md },
  hour: { flex: 1 },
});
