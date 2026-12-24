import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import {
  Card,
  Delta,
  PressableScale,
  ProgressBar,
  Skeleton,
  SportImage,
  StatBlock,
  Text,
  Ticker,
} from '@/components/ui';
import { cities } from '@/data/places';
import { sports } from '@/data/sports';
import { useMe, usePulse } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { copy } from '@/lib/copy';
import { timeAgo } from '@/lib/dates';
import { formatNumber } from '@/lib/format';
import type { PulseView } from '@/services';
import { gradients, radius, space, ThemeScope, useTheme } from '@/theme';
import type { News } from '@/types/models';

import { LoadError } from '../LoadError';
import { useArticle } from '../post/Article';

const t = copy.pulse;

/** News and numbers of the sport, dense on purpose (APP.md, 8.5). */
export function Pulse() {
  const pulse = usePulse();
  if (pulse.isError) return <LoadError onRetry={() => pulse.refetch()} />;
  if (!pulse.data) {
    return (
      <View style={styles.root}>
        <Skeleton height={44} round={radius.inner} />
        <Skeleton height={260} round={radius.card} />
        <Skeleton height={150} round={radius.card} />
      </View>
    );
  }
  const { quotes, news, sellingOut, trends, week, previousWeek } = pulse.data;
  const [headline, ...rest] = news;
  return (
    <View style={styles.root} testID="pulse">
      <Ticker items={quotes} accessibilityLabel={t.live} />
      <Headline news={headline} />
      <Week week={week} previous={previousWeek} />
      <SellingOut events={sellingOut} />
      <Trends trends={trends} />
      <Card style={styles.module}>
        <Text variant="overline" color="muted">
          {t.latest}
        </Text>
        {rest.map((item, i) => (
          <NewsRow key={item.id} news={item} first={i === 0} />
        ))}
      </Card>
      <Text variant="caption" color="muted" align="center">
        {t.demo}
      </Text>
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
      <SportImage sport={news.sport} seed={news.id} shape="square" landscape="rio" runners={3} />
      <LinearGradient
        colors={gradients.photoScrim}
        locations={[0.1, 0.85]}
        style={StyleSheet.absoluteFill}
      />
      <ThemeScope scheme="dark">
        <Text variant="overline">
          {t.headline} · {t.sections[news.section]}
        </Text>
        <Text variant="h1">{news.title}</Text>
        <Text variant="caption">
          {news.source} · {timeAgo(news.publishedAt)}
        </Text>
      </ThemeScope>
    </PressableScale>
  );
}

function Week({ week, previous }: { week: PulseView['week']; previous: PulseView['week'] }) {
  const router = useAppRouter();
  const numbers = [
    { id: 'km', label: t.km, unit: 'km', decimals: 0 },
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
        <Text variant="overline" color="muted">
          {t.yourWeek}
        </Text>
        <Text variant="caption" color="muted">
          {t.versus}
        </Text>
      </View>
      <View style={styles.numbers}>
        {numbers.map(({ id, label, unit, decimals }) => {
          // Rounded before subtracting, so the change matches the numbers people see.
          const round = (value: number) => Number(value.toFixed(decimals));
          return (
            <View key={id} style={styles.flex}>
              <StatBlock
                label={label}
                value={round(week[id])}
                unit={unit}
                decimals={decimals}
                delta={{ value: round(round(week[id]) - round(previous[id])), decimals }}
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
      <Text variant="overline" color="muted">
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
              <Text variant="h3" numberOfLines={1} style={[styles.flex, styles.dense]}>
                {event.name}
              </Text>
              <Text variant="caption" color="muted">
                {filled}
              </Text>
            </View>
            <ProgressBar
              value={fill}
              label={filled}
              color={fill >= 0.95 ? 'bad' : fill >= 0.9 ? 'warn' : 'brand'}
            />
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
        <Text variant="overline" color="muted">
          {t.trending(me ? cities[me.city].name : '')}
        </Text>
        <Text variant="caption" color="muted">
          {t.trendingNote}
        </Text>
      </View>
      <View style={styles.trends}>
        {trends.map(({ sport, change }) => {
          const { icon: Icon, name } = sports[sport];
          return (
            <View key={sport} style={[styles.trend, { backgroundColor: colors.surfaceRaised }]}>
              <Icon size={18} color={colors.ink} strokeWidth={2} />
              <View style={styles.flex}>
                <Text variant="caption" numberOfLines={1}>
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
      <View style={styles.spread}>
        <Text variant="caption" color="brandText">
          {t.sections[news.section]}
        </Text>
        <Text variant="caption" color="muted">
          {timeAgo(news.publishedAt)}
        </Text>
      </View>
      <Text variant="h3" style={styles.dense}>
        {news.title}
      </Text>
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
    borderRadius: radius.card,
    overflow: 'hidden',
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
    borderRadius: radius.inner,
  },
  news: { gap: 2, paddingTop: space.md },
});
