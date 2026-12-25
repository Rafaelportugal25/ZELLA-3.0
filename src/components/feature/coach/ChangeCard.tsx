import { ArrowRight, Check, Undo2 } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Text, useToast } from '@/components/ui';
import { useApplyChange, useUndoChange } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { formatDay } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { hoursText, shortLine } from '@/lib/plan';
import type { ChangeStatus } from '@/services';
import { space, useTheme } from '@/theme';
import type { PlanChange } from '@/types/models';

const t = copy.coach;
const MAX_ROWS = 4;

interface ChangeCardProps {
  change: PlanChange;
  status: ChangeStatus;
  messageId: string;
}

/** "Nova versão do plano": each day before and after, and the way in and out of it. */
export function ChangeCard({ change, status, messageId }: ChangeCardProps) {
  const router = useAppRouter();
  const { showToast } = useToast();
  const { mutateAsync: apply, isPending: applying } = useApplyChange();
  const { mutateAsync: undo, isPending: undoing } = useUndoChange();
  const failed = (error: unknown) => showToast(errorText(error), 'error');
  return (
    <Card style={styles.card} testID="coach-change">
      <View>
        <Text variant="headline" accessibilityRole="header">
          {t.change}
        </Text>
        <Text variant="callout" color="muted">
          {t.changeLabel(change.days.length)}
        </Text>
      </View>
      <ChangeRows change={change} />
      {status === 'pending' || status === 'undone' ? (
        <View style={styles.buttons}>
          <Button
            icon={Check}
            size="sm"
            label={status === 'undone' ? t.again : t.apply}
            loading={applying}
            testID="coach-apply"
            onPress={() =>
              void apply(messageId).then(() => {
                haptic.success();
                showToast(t.toasts.applied);
              }, failed)
            }
          />
          {status === 'undone' ? (
            <Text variant="callout" color="muted">
              {t.undone}
            </Text>
          ) : null}
        </View>
      ) : null}
      {status === 'applied' ? (
        <View style={styles.buttons}>
          <Button
            size="sm"
            variant="secondary"
            icon={Undo2}
            label={t.undo}
            loading={undoing}
            testID="coach-undo"
            onPress={() => void undo(messageId).then(() => showToast(t.toasts.undone), failed)}
          />
          <Button
            size="sm"
            variant="secondary"
            label={t.seePlan}
            testID="coach-plan"
            onPress={() => router.dismissTo('/plan')}
          />
        </View>
      ) : null}
      {status === 'applied' || status === 'kept' ? (
        <Text variant="callout" color="blueText" testID="coach-applied">
          {t.applied}
        </Text>
      ) : null}
      {status === 'expired' ? (
        <Text variant="callout" color="muted">
          {t.expired}
        </Text>
      ) : null}
    </Card>
  );
}

/** The days that change. Also used, with sample data, in the preview for who is not Pro. */
export function ChangeRows({ change }: { change: PlanChange }) {
  const { colors } = useTheme();
  const { minutes, days } = change;
  return (
    <>
      <View style={styles.columns}>
        <Text variant="label" color="subtle" style={styles.flex}>
          {t.before}
        </Text>
        <View style={styles.arrow} />
        <Text variant="label" color="subtle" style={styles.flex}>
          {t.after}
        </Text>
      </View>
      {days.slice(0, MAX_ROWS).map(({ date, before, after }) => (
        <View
          key={date}
          accessible
          accessibilityLabel={`${formatDay(date)}. ${t.before}: ${shortLine(before)}. ${t.after}: ${shortLine(after)}`}
          style={[styles.row, { borderTopColor: colors.line }]}
        >
          <Text variant="callout" color="muted">
            {formatDay(date)}
          </Text>
          <View style={styles.columns}>
            <Text color="muted" style={[styles.small, styles.flex]}>
              {shortLine(before)}
            </Text>
            <ArrowRight size={16} color={colors.muted} strokeWidth={2} />
            <Text variant="headline" style={[styles.small, styles.flex]}>
              {shortLine(after)}
            </Text>
          </View>
        </View>
      ))}
      {days.length > MAX_ROWS ? (
        <Text variant="callout" color="muted">
          {t.more(days.length - MAX_ROWS)}
        </Text>
      ) : null}
      <View
        accessible
        accessibilityLabel={`${t.load}. ${t.before}: ${hoursText(minutes.before)}. ${t.after}: ${hoursText(minutes.after)}`}
        style={[styles.load, { borderTopColor: colors.line }]}
      >
        <Text variant="callout" color="muted" style={styles.flex}>
          {t.load}
        </Text>
        <Text variant="metricSm" color="muted">
          {hoursText(minutes.before)}
        </Text>
        <ArrowRight size={16} color={colors.muted} strokeWidth={2} />
        <Text variant="metricSm">{hoursText(minutes.after)}</Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: space.md, alignSelf: 'stretch' },
  arrow: { width: 16 },
  row: { gap: 2, borderTopWidth: 1, paddingTop: space.md },
  small: { fontSize: 14, lineHeight: 20 },
  columns: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  load: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderTopWidth: 1,
    paddingTop: space.md,
  },
  buttons: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.sm },
});
