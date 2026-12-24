import { CalendarCheck, Flame, MapPin, Trophy, Users, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { LoadError } from '@/components/feature/LoadError';
import {
  Card,
  EmptyState,
  LevelBadge,
  ProgressBar,
  Screen,
  Skeleton,
  StatBlock,
  Text,
} from '@/components/ui';
import { useMe, useXpHistory } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import { formatDay, monthTitle } from '@/lib/dates';
import { formatNumber } from '@/lib/format';
import { byMonth } from '@/lib/profile';
import { XP } from '@/lib/scoring';
import type { UserView } from '@/services';
import { radius, space, useTheme } from '@/theme';
import type { XpEntry } from '@/types/models';

const t = copy.xp;
const icons: Record<XpEntry['reason'], LucideIcon> = {
  workout: Flame,
  checkin: MapPin,
  streak: CalendarCheck,
  challenge: Trophy,
  community: Users,
};
const reasons = Object.keys(XP) as XpEntry['reason'][];

/** The level, and every XP that led to it, month by month. */
export default function XpScreen() {
  const router = useAppRouter();
  const goBack = useGoBack('/profile/me');
  const me = useMe();
  const history = useXpHistory();
  return (
    <Screen name="xp" header={{ title: t.title, onBack: goBack }} contentStyle={styles.page}>
      {me.isError || history.isError ? (
        <LoadError
          onRetry={() => {
            void me.refetch();
            void history.refetch();
          }}
        />
      ) : me.data && history.data ? (
        <>
          <Level me={me.data} />
          {history.data.length === 0 ? (
            <EmptyState
              {...t.empty}
              cta={{ label: t.register, onPress: () => router.push('/activity/new') }}
            />
          ) : (
            <History entries={history.data} total={me.data.xp} />
          )}
          <How />
        </>
      ) : (
        <>
          <Skeleton height={164} round={radius.xl} />
          <Skeleton height={320} round={radius.lg} />
        </>
      )}
    </Screen>
  );
}

function Level({ me }: { me: UserView }) {
  const { tier, next, progress, missing } = me.tier;
  return (
    <Card hero variant="raised" style={styles.level} testID="xp-level">
      <LevelBadge tier={tier} />
      <StatBlock size="metricXl" label={t.total} value={me.xp} unit="XP" />
      {next ? (
        <>
          <ProgressBar value={progress} label={t.progress(copy.level.tiers[next])} />
          <Text>{t.missing(formatNumber(missing), copy.level.tiers[next])}</Text>
        </>
      ) : (
        <Text>{t.top}</Text>
      )}
    </Card>
  );
}

function History({ entries, total }: { entries: XpEntry[]; total: number }) {
  const { colors } = useTheme();
  const sum = (items: XpEntry[]) => items.reduce((all, { amount }) => all + amount, 0);
  const before = total - sum(entries);
  return (
    <>
      {byMonth(entries).map(({ key, date, items }) => (
        <View key={key} style={styles.month} testID="xp-month">
          <View style={styles.spread}>
            <Text variant="headline" accessibilityRole="header">
              {monthTitle(date)}
            </Text>
            <Text variant="metricSm">{t.amount(formatNumber(sum(items)))}</Text>
          </View>
          <Card style={styles.list}>
            {items.map(({ id, reason, amount, createdAt }, i) => {
              const Icon = icons[reason];
              return (
                <View
                  key={id}
                  style={[
                    styles.entry,
                    i > 0 ? { borderTopWidth: 1, borderTopColor: colors.line } : null,
                  ]}
                >
                  <Icon size={20} color={colors.blueText} strokeWidth={1.75} />
                  <View style={styles.flex}>
                    <Text variant="headline" style={styles.small}>
                      {t.reasons[reason]}
                    </Text>
                    <Text variant="callout" color="muted">
                      {formatDay(createdAt)}
                    </Text>
                  </View>
                  <Text variant="metricSm" color="blueText">
                    {t.amount(formatNumber(amount))}
                  </Text>
                </View>
              );
            })}
          </Card>
        </View>
      ))}
      {before > 0 ? (
        <Text variant="callout" color="muted" align="center">
          {t.before(formatNumber(before))}
        </Text>
      ) : null}
    </>
  );
}

function How() {
  return (
    <Card style={styles.how}>
      <Text variant="headline" accessibilityRole="header">
        {t.how}
      </Text>
      {reasons.map((reason) => (
        <View key={reason} style={styles.spread}>
          <Text>{t.reasons[reason]}</Text>
          <Text variant="headline">{t.amount(formatNumber(XP[reason]))}</Text>
        </View>
      ))}
      <Text variant="callout" color="muted">
        {t.note}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { gap: space.xxl },
  level: { gap: space.md },
  month: { gap: space.md },
  spread: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  list: { paddingVertical: space.xs },
  entry: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  small: { fontSize: 15, lineHeight: 20 },
  how: { gap: space.md },
});
