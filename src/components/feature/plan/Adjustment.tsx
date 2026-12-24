import { MessageCircle } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Card, ProGate, Text } from '@/components/ui';
import { copy } from '@/lib/copy';
import { recoveryBand, type Band } from '@/lib/day';
import { shortLine } from '@/lib/plan';
import type { PlanOverview } from '@/services';
import { radius, space, useTheme } from '@/theme';

const t = copy.plan;
const BANDS: Band[] = ['good', 'warn', 'bad'];

interface AdjustmentProps {
  overview: PlanOverview;
  /** Undefined without a device. */
  recovery: number | undefined;
  isPro: boolean;
}

/** What recovery does to today's session, in the three bands. Behind Pro, together with the coach. */
export function Adjustment({ overview, recovery, isPro }: AdjustmentProps) {
  const { colors } = useTheme();
  if (!isPro) {
    return (
      <Card style={styles.card} testID="plan-pro">
        <Text variant="headline" accessibilityRole="header">
          {t.pro.title}
        </Text>
        <Text color="muted" style={styles.small}>
          {t.pro.text}
        </Text>
        <ProGate
          isPro={false}
          feature="adaptive_plan"
          preview={
            <View style={styles.preview}>
              <View style={[styles.sample, { backgroundColor: colors.track }]}>
                <MessageCircle size={16} color={colors.ink} strokeWidth={1.75} />
                <Text style={styles.small}>{t.pro.sample}</Text>
              </View>
              <Bands overview={overview} recovery={recovery} />
            </View>
          }
        >
          {null}
        </ProGate>
      </Card>
    );
  }
  if (recovery === undefined) return null;
  const { today } = overview;
  const { adjustment } = today;
  return (
    <Card style={styles.card} testID="plan-adjustment">
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text variant="label" color="subtle">
            {t.adjust.title}
          </Text>
          <Text variant="headline" accessibilityRole="header" testID="adjustment-result">
            {adjustment ? t.adjust[adjustment.kind] : t.adjust.off}
          </Text>
        </View>
        <Text variant="metric" accessibilityLabel={`${copy.day.recovery}: ${recovery}%`}>
          {recovery}%
        </Text>
      </View>
      {adjustment && adjustment.kind !== 'kept' ? (
        <Text color="muted" style={styles.small}>
          {t.adjust.was(shortLine(adjustment.before))}
        </Text>
      ) : null}
      {adjustment ? (
        <Bands overview={overview} recovery={recovery} />
      ) : (
        <Text color="muted" style={styles.small}>
          {today.status === 'done' ? t.adjust.done : today.workout ? t.adjust.fixed : t.adjust.rest}
        </Text>
      )}
    </Card>
  );
}

function Bands({ overview, recovery }: { overview: PlanOverview; recovery: number | undefined }) {
  const { colors } = useTheme();
  const now = recovery === undefined ? null : recoveryBand(recovery);
  return (
    <View style={styles.bands}>
      {BANDS.map((band) => {
        const workout = overview.bands?.[band];
        const isNow = band === now;
        return (
          <View
            key={band}
            style={[
              styles.band,
              {
                borderColor: isNow ? colors.blue : colors.line,
                backgroundColor: isNow ? colors.blueSoft : 'transparent',
              },
            ]}
          >
            <View style={[styles.dot, { backgroundColor: isNow ? colors.blue : colors.track }]} />
            <View style={styles.flex}>
              <Text variant="callout" color="muted">
                {[t.adjust.bands[band], isNow ? t.adjust.now : null].filter(Boolean).join(' · ')}
              </Text>
              <Text variant="headline" numberOfLines={1} style={styles.small}>
                {workout ? `${workout.title} · ${copy.day.zone(workout.zone)}` : t.rest}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: space.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  small: { fontSize: 14, lineHeight: 20 },
  preview: { gap: space.md },
  sample: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.md,
  },
  bands: { gap: space.sm },
  band: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
