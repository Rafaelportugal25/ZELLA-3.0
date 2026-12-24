import { Check } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Avatar, Card, PressableScale, ProgressBar, Text } from '@/components/ui';
import { useAppRouter } from '@/hooks/use-app-router';
import { amountNumber, amountText, deadlineText, endText, percentText } from '@/lib/communities';
import { copy } from '@/lib/copy';
import type { ChallengeView } from '@/services';
import { space, useTheme } from '@/theme';

const t = copy.challenge;

const share = (value: number, goal: number) => Math.min(1, value / goal);

interface GoalProps {
  title: string;
  value: number;
  challenge: ChallengeView;
  goal: number;
  testID?: string;
}

/** Bar with goal, current and deadline under it. */
export function Goal({ title, value, challenge, goal, testID }: GoalProps) {
  const { unit } = challenge;
  const facts = [
    [t.goal, amountText(goal, unit)],
    [t.current, amountText(value, unit)],
    [t.deadline, endText(challenge)],
  ];
  return (
    <Card style={styles.goal} testID={testID}>
      <View style={styles.row}>
        <Text variant="headline" style={styles.flex}>
          {title}
        </Text>
        <Text variant="metricSm">{percentText(value, goal)}</Text>
      </View>
      <ProgressBar
        value={share(value, goal)}
        label={`${title}: ${t.progress(amountNumber(value), amountText(goal, unit))}`}
      />
      <View style={styles.facts}>
        {facts.map(([label, text]) => (
          <View key={label} style={styles.flex}>
            <Text variant="callout" color="muted">
              {label}
            </Text>
            <Text variant="metricSm" numberOfLines={1} adjustsFontSizeToFit>
              {text}
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

/** Line of the lists: the progress of the person or, from outside, of the community. */
export function ChallengeCard({ challenge }: { challenge: ChallengeView }) {
  const router = useAppRouter();
  const { colors } = useTheme();
  const { id, title, community, joined, myProgress, goal, unit, isDone } = challenge;
  const [value, target] = joined
    ? [myProgress, goal]
    : [challenge.communityProgress, challenge.communityGoal];
  const progress = t.progress(amountNumber(value), amountText(target, unit));
  return (
    <Card
      onPress={() => router.push(`/challenge/${id}`)}
      accessibilityLabel={[
        title,
        community.name,
        `${joined ? t.mine : t.ours}: ${progress}`,
        deadlineText(challenge),
      ].join('. ')}
      testID={`challenge-${id}`}
      style={styles.goal}
    >
      <View style={styles.row}>
        <View style={styles.flex}>
          <Text variant="headline">{title}</Text>
          <Text variant="callout" color="muted">
            {community.name}
          </Text>
        </View>
        {isDone ? <Check size={18} color={colors.blueText} strokeWidth={2.5} /> : null}
        <Text variant="metricSm">{percentText(value, target)}</Text>
      </View>
      <ProgressBar value={share(value, target)} label={progress} color={isDone ? 'blue' : 'blue'} />
      <View style={styles.row}>
        <Text variant="callout" color="muted" style={styles.flex}>
          {joined ? t.mine : t.ours}: {progress}
        </Text>
        <Text variant="callout">{deadlineText(challenge)}</Text>
      </View>
    </Card>
  );
}

/** Positions of a ranking of people. */
export function Leaders({
  rows,
  meId,
}: {
  rows: { user: { id: string; name: string }; value: string; unit: string }[];
  meId: string;
}) {
  const router = useAppRouter();
  const { colors } = useTheme();
  return (
    <Card style={styles.table}>
      {rows.map(({ user, value, unit }, i) => {
        const isMe = user.id === meId;
        return (
          <PressableScale
            key={user.id}
            onPress={() => router.push(`/profile/${isMe ? 'me' : user.id}`)}
            accessibilityLabel={`${copy.communities.rank.place(i + 1)}. ${isMe ? copy.community.you : user.name}. ${value} ${unit}`}
            testID={`leader-${user.id}`}
            style={[
              styles.leader,
              i > 0 ? { borderTopColor: colors.line, borderTopWidth: 1 } : null,
              isMe ? { backgroundColor: colors.track } : null,
            ]}
          >
            <Text variant="metricSm" numberOfLines={1} style={styles.place}>
              {i + 1}
            </Text>
            <Avatar id={user.id} name={user.name} size="sm" />
            <Text variant="headline" numberOfLines={1} style={styles.flex}>
              {isMe ? copy.community.you : user.name}
            </Text>
            <View style={styles.amount}>
              <Text variant="mono">{value}</Text>
              <Text variant="callout" color="muted">
                {unit}
              </Text>
            </View>
          </PressableScale>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  goal: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  facts: { flexDirection: 'row', gap: space.md },
  amount: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  table: { padding: 0, overflow: 'hidden' },
  leader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  place: { width: 32, textAlign: 'center' },
});
