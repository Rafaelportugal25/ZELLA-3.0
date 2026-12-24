import { Award, Flag, Handshake, Users, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { EmptyState, Text } from '@/components/ui';
import { copy } from '@/lib/copy';
import { formatMonth, formatMonthDay } from '@/lib/dates';
import { formatDuration } from '@/lib/format';
import type { UserView } from '@/services';
import { space, useTheme } from '@/theme';
import type { ResumeItem } from '@/types/models';

import { NextEvents } from './NextEvents';

const t = copy.profile;
const GROUPS: { kind: ResumeItem['kind']; title: string; icon: LucideIcon }[] = [
  { kind: 'race', title: t.races, icon: Flag },
  { kind: 'club', title: t.clubs, icon: Users },
  { kind: 'sponsor', title: t.sponsors, icon: Handshake },
  { kind: 'certification', title: t.certifications, icon: Award },
];

/** The life in the sport, as a timeline (APP.md, 8.13). */
export function Resume({ user }: { user: UserView }) {
  const groups = GROUPS.map((group) => ({
    ...group,
    items: user.resume.filter(({ kind }) => kind === group.kind),
  })).filter(({ items }) => items.length > 0);
  return (
    <View style={styles.root} testID="profile-resume">
      {user.isMe ? <NextEvents /> : null}
      {groups.length === 0 ? <EmptyState {...t.noResume} /> : null}
      {groups.map(({ kind, title, icon, items }) => (
        <View key={kind} style={styles.group} testID={`resume-${kind}`}>
          <Text variant="headline" accessibilityRole="header">
            {title}
          </Text>
          <View>
            {items.map((item, i) => (
              <Item key={item.id} item={item} icon={icon} isLast={i === items.length - 1} />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

function whenOf({ kind, start, end }: ResumeItem): string {
  if (kind === 'race') return formatMonthDay(start);
  if (kind === 'certification') return formatMonth(start);
  return t.period(formatMonth(start), end ? formatMonth(end) : t.today);
}

function Item({
  item,
  icon: Icon,
  isLast,
}: {
  item: ResumeItem;
  icon: LucideIcon;
  isLast: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.item}>
      <View style={styles.rail}>
        <View style={[styles.dot, { backgroundColor: colors.track }]}>
          <Icon size={16} color={colors.blueText} strokeWidth={2} />
        </View>
        {isLast ? null : <View style={[styles.line, { backgroundColor: colors.line }]} />}
      </View>
      <View style={[styles.body, isLast ? null : styles.spaced]}>
        <Text variant="callout" color="muted">
          {whenOf(item)}
        </Text>
        <Text variant="headline">{item.title}</Text>
        {item.placing ? <Text color="muted">{item.placing}</Text> : null}
      </View>
      {item.resultSec ? <Text variant="metricSm">{formatDuration(item.resultSec)}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.xxxl },
  group: { gap: space.lg },
  item: { flexDirection: 'row', gap: space.md },
  rail: { alignItems: 'center' },
  dot: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  line: { flex: 1, width: 2 },
  body: { flex: 1, gap: 1 },
  spaced: { paddingBottom: space.xl },
});
