import { CircleHelp } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import {
  Avatar,
  Button,
  Card,
  Delta,
  PressableScale,
  Skeleton,
  Text,
  useSheet,
} from '@/components/ui';
import { useCommunities, useRanking } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { copy } from '@/lib/copy';
import { formatNumber } from '@/lib/format';
import type { RankedCommunity } from '@/lib/scoring';
import { fonts, radius, space, useTheme } from '@/theme';
import type { CityId } from '@/types/models';

import { LoadError } from '../LoadError';

const t = copy.communities;

/** Communities of a city by points per active member. */
export function CityRanking({ city }: { city: CityId }) {
  const ranking = useRanking(city);
  const mine = useCommunities({ mine: true });
  if (!ranking.data || !mine.data) {
    return ranking.isError || mine.isError ? (
      <LoadError
        onRetry={() => {
          void ranking.refetch();
          void mine.refetch();
        }}
      />
    ) : (
      <Skeleton height={420} round={radius.lg} />
    );
  }
  const myIds = new Set(mine.data.map(({ id }) => id));
  // The one the person leads matters most; otherwise, the best placed.
  const founded = mine.data.find((c) => c.role === 'founder' && c.city === city)?.id;
  const best =
    ranking.data.find((r) => r.community.id === founded) ??
    ranking.data.find((r) => myIds.has(r.community.id));
  return (
    <>
      {best ? <MyPlace row={best} above={ranking.data[best.position - 2]} /> : null}
      <Card style={styles.table}>
        <View style={styles.legend}>
          <Text variant="callout" color="muted">
            {t.rank.perMember}
          </Text>
        </View>
        {ranking.data.map((row) => (
          <Row
            key={row.community.id}
            row={row}
            isMine={myIds.has(row.community.id)}
            isBest={row === best}
          />
        ))}
      </Card>
    </>
  );
}

/** Two decimals, because the first places are often that close. */
const pointsText = (value: number) => formatNumber(value, 2);

function MyPlace({ row, above }: { row: RankedCommunity; above?: RankedCommunity }) {
  // Never "0,00": the smallest step that can be read.
  const gap = above ? Math.max(0.01, above.pointsPerMember - row.pointsPerMember) : 0;
  return (
    <Card hero variant="raised" style={styles.mine} testID="my-place">
      <Text variant="metricXl">{row.position}º</Text>
      <View style={styles.flex}>
        <Text variant="label" color="blueText">
          {t.rank.yours}
        </Text>
        <Text variant="headline" accessibilityRole="header" numberOfLines={1}>
          {row.community.name}
        </Text>
        <Text variant="callout" color="muted">
          {above ? t.rank.gap(pointsText(gap), gap >= 2, above.position) : t.rank.first}
        </Text>
      </View>
    </Card>
  );
}

function Row({ row, isMine, isBest }: { row: RankedCommunity; isMine: boolean; isBest: boolean }) {
  const router = useAppRouter();
  const { colors } = useTheme();
  const { community, position, change, points, pointsPerMember } = row;
  const moved = change > 0 ? t.rank.up(change) : change < 0 ? t.rank.down(-change) : t.rank.same;
  const detail = t.rank.detail(
    formatNumber(points),
    formatNumber(community.activeMembers),
    community.activeMembers === 1,
  );
  return (
    <PressableScale
      onPress={() => router.push(`/community/${community.id}`)}
      accessibilityLabel={[
        t.rank.place(position),
        community.name,
        isMine ? t.rank.yours : null,
        moved,
        `${pointsText(pointsPerMember)} ${t.rank.perMember}`,
      ]
        .filter(Boolean)
        .join('. ')}
      testID={`rank-${community.id}`}
      style={[
        styles.row,
        { borderTopColor: colors.line },
        isBest ? { backgroundColor: colors.track } : null,
      ]}
    >
      <View style={styles.place}>
        <Text variant="metricSm">{position}</Text>
        <Delta
          text={change === 0 ? '=' : String(Math.abs(change))}
          direction={change > 0 ? 'up' : change < 0 ? 'down' : undefined}
          isGood={change > 0}
        />
      </View>
      <Avatar id={community.id} name={community.name} size="sm" />
      <View style={styles.flex}>
        <View style={styles.title}>
          <Text variant="headline" numberOfLines={1} style={styles.name}>
            {community.name}
          </Text>
          {isMine ? (
            <Text variant="callout" color="blueText">
              {t.rank.tag}
            </Text>
          ) : null}
        </View>
        <Text variant="callout" color="muted" numberOfLines={1}>
          {detail}
        </Text>
      </View>
      <Text variant="metricSm">{pointsText(pointsPerMember)}</Text>
    </PressableScale>
  );
}

export function HowButton() {
  const { openSheet } = useSheet();
  return (
    <Button
      variant="secondary"
      icon={CircleHelp}
      label={t.rank.howShort}
      accessibilityLabel={t.rank.how}
      testID="how-points"
      onPress={() => openSheet(<HowPoints />, { title: t.rank.how })}
    />
  );
}

function HowPoints() {
  const { closeSheet } = useSheet();
  const { how } = t;
  return (
    <View style={styles.sheet}>
      <Text color="muted">{how.intro}</Text>
      {[how.hour, how.checkin].map(({ value, text }) => (
        <Card key={value} style={styles.how}>
          <Text variant="metric">{value}</Text>
          <Text color="muted">{text}</Text>
        </Card>
      ))}
      <Text>{how.rule}</Text>
      <Text variant="callout" color="muted">
        {how.small}
      </Text>
      <Button full size="lg" variant="secondary" label={how.ok} onPress={() => closeSheet()} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  mine: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  table: { padding: 0, overflow: 'hidden' },
  legend: { alignItems: 'flex-end', paddingHorizontal: space.lg, paddingVertical: space.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  place: { width: 28, alignItems: 'center' },
  title: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  name: { flexShrink: 1, fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
  sheet: { gap: space.lg },
  how: { gap: 2 },
});
