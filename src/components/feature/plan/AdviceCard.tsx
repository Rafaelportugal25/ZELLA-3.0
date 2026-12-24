import { Droplets, Moon, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import type { PlanAdvice } from '@/ai';
import { Card, Text } from '@/components/ui';
import { copy } from '@/lib/copy';
import { formatNumber } from '@/lib/format';
import { hoursText } from '@/lib/plan';
import { radius, space, useTheme } from '@/theme';

const t = copy.plan.advice;

/** Water and sleep, from the engine. */
export function AdviceCard({ advice }: { advice: PlanAdvice }) {
  const { water, sleepHours, sleepReason } = advice;
  return (
    <Card style={styles.card} testID="plan-advice">
      <Text variant="headline" accessibilityRole="header">
        {t.title}
      </Text>
      <Item
        icon={Droplets}
        title={water ? t.waterToday(formatNumber(water.from), formatNumber(water.to)) : t.waterRest}
        text={t.waterText}
      />
      <Item
        icon={Moon}
        title={t.sleepGoal(hoursText(sleepHours * 60))}
        text={t.sleepReasons[sleepReason]}
      />
      <Text variant="callout" color="muted">
        {t.note}
      </Text>
    </Card>
  );
}

function Item({ icon: Icon, title, text }: { icon: LucideIcon; title: string; text: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.item}>
      <View style={[styles.icon, { backgroundColor: colors.track }]}>
        <Icon size={18} color={colors.ink} strokeWidth={1.75} />
      </View>
      <View style={styles.text}>
        <Text variant="headline" style={styles.small}>
          {title}
        </Text>
        <Text color="muted" style={styles.small}>
          {text}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.lg },
  item: { flexDirection: 'row', gap: space.md },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 2 },
  small: { fontSize: 14, lineHeight: 20 },
});
