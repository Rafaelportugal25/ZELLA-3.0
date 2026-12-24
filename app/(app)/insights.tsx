import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Advanced } from '@/components/feature/insights/Advanced';
import {
  BestHour,
  Consistency,
  Engagement,
  HoursChart,
  Pace,
  Sports,
  Totals,
} from '@/components/feature/insights/Basics';
import { YearCard } from '@/components/feature/insights/YearCard';
import { LoadError } from '@/components/feature/LoadError';
import { EmptyState, Screen, SegmentedControl, Skeleton, Text } from '@/components/ui';
import { useInsights, useIsPro, useMe } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import { PERIODS, type Insights, type Period } from '@/lib/insights';
import type { UserView } from '@/services';
import { radius, space } from '@/theme';

const t = copy.insights;
const options = PERIODS.map((value) => ({ value, label: t.periods[value] }));

export default function InsightsScreen() {
  const goBack = useGoBack('/profile/me');
  const [period, setPeriod] = useState<Period>('week');
  const me = useMe();
  const insights = useInsights(period);
  return (
    <Screen name="insights" header={{ title: t.title, onBack: goBack }} contentStyle={styles.page}>
      <SegmentedControl
        options={options}
        value={period}
        onChange={setPeriod}
        accessibilityLabel={t.period}
      />
      {insights.isError || me.isError ? (
        <LoadError
          onRetry={() => {
            void me.refetch();
            void insights.refetch();
          }}
        />
      ) : insights.data && me.data ? (
        <Content insights={insights.data} me={me.data} />
      ) : (
        <>
          <Skeleton height={112} round={radius.card} />
          <Skeleton height={260} round={radius.card} />
          <Skeleton height={190} round={radius.card} />
        </>
      )}
    </Screen>
  );
}

function Content({ insights, me }: { insights: Insights; me: UserView }) {
  const router = useAppRouter();
  const isPro = useIsPro();
  const { period, sports, best, heat, engagement, hasWorkouts } = insights;
  if (!hasWorkouts) {
    return (
      <EmptyState
        title={t.empty.title}
        text={t.empty.text}
        cta={{ label: t.empty.cta, onPress: () => router.push('/activity/new') }}
      />
    );
  }
  return (
    <View style={styles.page} testID={`insights-${period}`}>
      <Text variant="caption" color="muted" align="center">
        {t.ranges[period]}
      </Text>
      <Totals insights={insights} />
      <HoursChart key={period} insights={insights} />
      <Sports parts={sports} note={period === 'year' ? t.detail : undefined} />
      {best ? <BestHour best={best} /> : null}
      <Consistency heat={heat} />
      <Pace insights={insights} />
      <Engagement engagement={engagement} />
      <YearCard me={me} />
      <Advanced isPro={isPro} />
    </View>
  );
}

const styles = StyleSheet.create({ page: { gap: space.md } });
