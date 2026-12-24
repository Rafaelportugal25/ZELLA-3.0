import { StyleSheet, View } from 'react-native';

import { COACH_EXAMPLES } from '@/ai';
import { Card, ProGate, Text } from '@/components/ui';
import { copy } from '@/lib/copy';
import type { PlanOverview } from '@/services';
import { space } from '@/theme';

import { CoachBubble } from './Bubbles';
import { ChangeRows } from './ChangeCard';

const t = copy.coach;

/** What the coach does, dimmed, for who is not Pro. Uses today's session as the example. */
export function CoachPreview({ overview }: { overview: PlanOverview }) {
  const { today, bands } = overview;
  const before = bands?.good ?? null;
  return (
    <Card style={styles.card} testID="coach-locked">
      <Text variant="title" style={styles.title}>
        {t.pro.title}
      </Text>
      <Text color="muted">{t.pro.text}</Text>
      <ProGate
        isPro={false}
        feature="coach"
        preview={
          <View style={styles.sample}>
            <CoachBubble isMine text={COACH_EXAMPLES[0]} />
            <CoachBubble text={t.hello} />
            <Card variant="raised" style={styles.change}>
              <Text variant="headline" accessibilityRole="header">
                {t.change}
              </Text>
              <ChangeRows
                change={{
                  days: [{ date: today.date, before, after: bands?.bad ?? null }],
                  minutes: { before: 290, after: 265 },
                }}
              />
            </Card>
          </View>
        }
      >
        {null}
      </ProGate>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md, padding: space.xl },
  title: { fontSize: 24, lineHeight: 29 },
  sample: { gap: space.md },
  change: { gap: space.md },
});
