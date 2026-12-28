import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import {
  Card,
  Delta,
  PressableScale,
  ProgressBar,
  Skeleton,
  Photo,
  StatBlock,
  Text,
  Ticker,
} from '@/components/ui';
import { cities } from '@/data/places';
import { sports } from '@/data/sports';
import { useMe, usePulse } from '@/hooks/queries';
import { useIsReal } from '@/hooks/use-auth';
import { useAppRouter } from '@/hooks/use-app-router';
import { copy } from '@/lib/copy';
import { timeAgo } from '@/lib/dates';
import { formatNumber } from '@/lib/format';
import type { PulseView } from '@/services';
import { gradients, radius, space, ThemeScope, useTheme, scrimStops } from '@/theme';
import type { News } from '@/types/models';

import { LoadError } from '../LoadError';
import { useArticle } from '../post/Article';

const t = copy.pulse;

/** News and numbers of the sport, dense on purpose (APP.md, 8.5). */
export function Pulse() {
  const pulse = usePulse();
  const { colors } = useTheme();
  const isReal = useIsReal();
  if (pulse.isError) return <LoadError onRetry={() => pulse.refetch()} />;
  if (!pulse.data) {
    return (
      <View style={styles.root}>
        <Skeleton height={44} round={radius.md} />
        <Skeleton height={260} round={radius.lg} />
        <Skeleton height={150} round={radius.lg} />
      </View>
    );
  }
  const { quotes, news, sellingOut, trends, week, previousWeek } = pulse.data;
  // A young city may have no news and no full events yet: what is empty does not show.
  const [headline, ...rest] = news as [News?, ...News[]];
  return (
    <View style={styles.root} testID="pulse">
      {quotes.length > 0 ? <Ticker items={quotes} accessibilityLabel={t.live} /> : null}
      {headline ? <Headline news={headline} /> : null}
      <Week week={week} previous={previousWeek} />
      {sellingOut.length > 0 ? <SellingOut events={sellingOut} /> : null}
      {trends.length > 0 ? <Trends trends={trends} /> : null}
      {rest.length > 0 ? (
        <Card style={styles.module}>
          <Text variant="label" color="subtle">
            {t.latest}
          </Text>
          {rest.map((item, i) => (
            <NewsRow key={item.id} news={item} first={i === 0} />
          ))}
        </Card>
      ) : null}
      {isReal ? null : (
        <View style={styles.seal}>
          <View style={[styles.stamp, { borderColor: colors.line }]}>
            <Text variant="label" color="muted">
              {t.demo}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

function Headline({ news }: { news: News }) {
  const openArticle = useArticle();
  return (
    <PressableScale
      onPress={() => openArticle(news)}
      accessibilityLabel={news.title}
      testID="headline"
      style={styles.headline}
    >
      <Photo sport={news.sport} seed={news.id} />
      <LinearGradient
        colors={gradients.photoScrim}
        locations={scrimStops}
        style={StyleSheet.absoluteFill}
      />
      <ThemeScope scheme="dark">
        <Text variant="label">
          {t.headline} · {t.sections[news.section]}
        </Text>
        <Text variant="title">{news.title}</Text>
        <Text variant="callout">
          {news.source} · {timeAgo(news.publishedAt)}
        </Text>
      </ThemeScope>
    </PressableScale>
  );
}

function Week({ week, previous }: { week: PulseView['week']; previous: PulseView['week'] }) {
  const router = useAppRouter();
  const numbers = [
    { id: 'steps', label: t.steps, unit: undefined, decimals: 0 },
    { id: 'hours', label: t.hours, unit: 'h', decimals: 1 },
    { id: 'workouts', label: t.workouts, unit: undefined, decimals: 0 },
  ] as const;
  return (
    <Card
      style={styles.module}
      testID="pulse-week"
      onPress={() => router.push('/insights')}
      accessibilityLabel={`${t.yourWeek}. ${t.openInsights}`}
    >
      <View style={styles.spread}>
        <Text variant="label" color="subtle">
          {t.yourWeek}
        </Text>
        <Text variant="callout" color="muted">
          {t.versus}
        </Text>
      </View>
      <View style={styles.numbers}>
        {numbers.map(({ id, label, unit, decimals }) => {
          // Rounded before subtracting, so the change matches the numbers people see.
          const round = (value: number) => Number(value.toFixed(decimals));
          return (
            <View key={id} style={styles.number}>
              <StatBlock
                size="metric"
                label={label}
                value={round(week[id])}
                unit={unit}
                decimals={decimals}
                delta={{ value: round(round(week[id]) - round(previous[id])), decimals }}
              />
              <ProgressBar
                value={week[id] / Math.max(week[id], previous[id], 1)}
                label={`${label}. ${t.versus}`}
              />
            </View>
          );
        })}
      </View>
    </Card>
  );
}

function SellingOut({ events }: { events: PulseView['sellingOut'] }) {
  const router = useAppRouter();
  return (
    <Card style={styles.module}>
      <Text variant="label" color="subtle">
        {t.sellingOut}
      </Text>
      {events.map((event) => {
        const fill = event.goingCount / event.capacity;
        const filled = t.filled(formatNumber(fill * 100));
        return (
          <PressableScale
            key={event.id}
            onPress={() => router.push(`/event/${event.id}`)}
            accessibilityLabel={`${event.name}, ${filled}`}
            testID={`selling-${event.id}`}
            style={styles.selling}
          >
            <View style={styles.spread}>
              <Text variant="headline" numberOfLines={1} style={[styles.flex, styles.dense]}>
                {event.name}
              </Text>
              <Text variant="callout" color="muted">
                {filled}
              </Text>
            </View>
            <ProgressBar value={fill} label={filled} color="blue" />
          </PressableScale>
        );
      })}
    </Card>
  );
}

function Trends({ trends }: { trends: PulseView['trends'] }) {
  const { colors } = useTheme();
  const me = useMe().data;
  return (
    <Card style={styles.module}>
      <View>
        <Text variant="label" color="subtle">
          {t.trending(me ? cities[me.city].name : '')}
        </Text>
        <Text variant="callout" color="muted">
          {t.trendingNote}
        </Text>
      </View>
      <View style={styles.trends}>
        {trends.map(({ sport, change }) => {
          const { icon: Icon, name } = sports[sport];
          return (
            <View key={sport} style={[styles.trend, { backgroundColor: colors.surface2 }]}>
              <Icon size={18} color={colors.ink} strokeWidth={2} />
              <View style={styles.flex}>
                <Text variant="callout" numberOfLines={1}>
                  {name}
                </Text>
                <Delta
                  text={`${formatNumber(Math.abs(change))}%`}
                  direction={change < 0 ? 'down' : 'up'}
                  isGood={change >= 0}
                />
              </View>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

function NewsRow({ news, first }: { news: News; first: boolean }) {
  const openArticle = useArticle();
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={() => openArticle(news)}
      accessibilityLabel={news.title}
      testID={`news-${news.id}`}
      style={[styles.news, first ? null : { borderTopWidth: 1, borderTopColor: colors.line }]}
    >
      <View style={styles.flex}>
        <Text variant="mono" color="muted">
          {timeAgo(news.publishedAt)} · {t.sections[news.section]}
        </Text>
        <Text variant="headline" style={styles.dense}>
          {news.title}
        </Text>
      </View>
      <View style={styles.thumb}>
        <Photo sport={news.sport} seed={news.id} thumb />
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.md },
  flex: { flex: 1 },
  headline: {
    minHeight: 280,
    padding: space.lg,
    gap: space.sm,
    justifyContent: 'flex-end',
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  seal: { alignItems: 'center' },
  stamp: {
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderWidth: 1,
    borderRadius: radius.pill,
  },
  module: { gap: space.md },
  spread: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  numbers: { flexDirection: 'row', gap: space.md },
  selling: { gap: 6, minHeight: 40, justifyContent: 'center' },
  dense: { fontSize: 15, lineHeight: 20 },
  trends: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  trend: {
    flexBasis: '45%',
    flexGrow: 1,
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
  },
  number: { flex: 1, gap: space.md },
  news: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingTop: space.md },
  thumb: { width: 72, height: 72, borderRadius: radius.md, overflow: 'hidden' },
});
