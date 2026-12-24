import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PressableScale, SegmentedControl, Skeleton, Text, useSheet } from '@/components/ui';
import { sports } from '@/data/sports';
import { useActivities, useAgenda } from '@/hooks/queries';
import { activityMetrics } from '@/lib/metrics';
import { useUnits } from '@/hooks/use-units';
import { copy } from '@/lib/copy';
import { formatDay } from '@/lib/dates';
import { radius, space, useTheme } from '@/theme';
import type { Message } from '@/types/models';

import { whenText } from '../event/EventCards';
import { EventPhoto } from '../event/EventPhoto';
import { LoadError } from '../LoadError';

const t = copy.messages;
type Attachment = NonNullable<Message['attachment']>;
type Kind = keyof typeof t.attachTabs;
const tabs = (['activity', 'event'] satisfies Kind[]).map((value) => ({
  value,
  label: t.attachTabs[value],
}));
const RECENT = 8;

/** My workouts and my events, to send as a card. */
export function AttachSheet({ onPick }: { onPick: (attachment: Attachment) => void }) {
  const { closeSheet } = useSheet();
  const { colors } = useTheme();
  const [kind, setKind] = useState<Kind>('activity');
  const units = useUnits();
  const activities = useActivities('me');
  const agenda = useAgenda();
  const query = kind === 'activity' ? activities : agenda;

  const items =
    kind === 'activity'
      ? activities.data?.slice(0, RECENT).map((activity) => {
          const { icon: Icon } = sports[activity.sport];
          const [first] = activityMetrics(activity, units);
          return {
            id: activity.id,
            title: activity.title,
            line: `${formatDay(activity.startedAt)} · ${[first.value, first.unit].filter(Boolean).join(' ')}`,
            picture: <Icon size={20} color={colors.ink} strokeWidth={1.75} />,
          };
        })
      : agenda.data?.map((event) => ({
          id: event.id,
          title: event.name,
          line: whenText(event),
          picture: <EventPhoto event={event} shape="square" />,
        }));

  return (
    <View style={styles.root}>
      <SegmentedControl
        options={tabs}
        value={kind}
        onChange={setKind}
        accessibilityLabel={t.attach}
      />
      {items ? (
        items.length === 0 ? (
          <Text color="muted" align="center">
            {kind === 'activity' ? t.noActivities : t.noEvents}
          </Text>
        ) : (
          items.map(({ id, title, line, picture }) => (
            <PressableScale
              key={id}
              onPress={() => closeSheet(() => onPick({ kind, id }))}
              accessibilityLabel={`${title}. ${line}`}
              testID={`attach-${id}`}
              style={styles.row}
            >
              <View style={[styles.picture, { backgroundColor: colors.track }]}>{picture}</View>
              <View style={styles.text}>
                <Text variant="h3" numberOfLines={1}>
                  {title}
                </Text>
                <Text variant="caption" color="muted">
                  {line}
                </Text>
              </View>
            </PressableScale>
          ))
        )
      ) : query.isError ? (
        <LoadError onRetry={() => query.refetch()} />
      ) : (
        [1, 2, 3, 4].map((i) => <Skeleton key={i} height={48} />)
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  picture: {
    width: 48,
    height: 48,
    borderRadius: radius.inner,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1 },
});
