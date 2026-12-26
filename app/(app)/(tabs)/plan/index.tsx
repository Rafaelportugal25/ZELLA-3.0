import { isSameDay } from 'date-fns';
import { useLocalSearchParams } from 'expo-router';
import { Sparkles } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { LoadError } from '@/components/feature/LoadError';
import { Adjustment } from '@/components/feature/plan/Adjustment';
import { GoalLine } from '@/components/feature/plan/GoalLine';
import { MonthView } from '@/components/feature/plan/MonthView';
import { RecoveryView } from '@/components/feature/plan/RecoveryView';
import { WeekView } from '@/components/feature/plan/WeekView';
import { WorkoutCard } from '@/components/feature/plan/WorkoutCard';
import { Button, Card, Screen, SegmentedControl, Skeleton, WeekStrip } from '@/components/ui';
import { useHealth, useIsPro, usePlanOverview, useRetryFailed, useWeek } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { useDuePaywall } from '@/hooks/use-paywall';
import { copy } from '@/lib/copy';
import { radius, space } from '@/theme';

const t = copy.plan;
const TABS = ['today', 'week', 'month', 'recovery'] as const;
type Tab = (typeof TABS)[number];
const TRIGGERS = ['first_recovery'] as const;

export default function PlanScreen() {
  const router = useAppRouter();
  const isPro = useIsPro();
  const retry = useRetryFailed();
  const week = useWeek();
  const overview = usePlanOverview();
  const health = useHealth(1);
  // A link may ask for one of the views. Each visit counts, even to the same view.
  const { view, at } = useLocalSearchParams<{ view?: string; at?: string }>();
  const asked = TABS.find((name) => name === view) ?? 'today';
  const [tab, setTab] = useState<Tab>(asked);
  const [visit, setVisit] = useState(at);
  if (at !== visit) {
    setVisit(at);
    setTab(asked);
  }
  const [picked, setPicked] = useState<Date | null>(null);

  useDuePaywall(TRIGGERS, tab === 'recovery' && health.data?.at(-1)?.recovery !== undefined);

  const selected = picked ?? new Date();
  const day =
    week.data?.find(({ date }) => isSameDay(new Date(date), selected)) ??
    week.data?.find(({ date }) => isSameDay(new Date(date), new Date()));
  const isToday = day !== undefined && isSameDay(new Date(day.date), new Date());
  const failed = week.isError || overview.isError;

  return (
    <Screen
      name="plan"
      withTabBar
      header={{
        title: t.title,
        actions: (
          <Button
            size="sm"
            variant="secondary"
            icon={Sparkles}
            label={t.coach}
            testID="plan-coach"
            onPress={() => router.push('/coach')}
          />
        ),
      }}
      contentStyle={styles.page}
    >
      {overview.data ? <GoalLine race={overview.data.race} /> : <Skeleton height={44} />}
      <SegmentedControl
        options={TABS.map((value) => ({ value, label: t.tabs[value] }))}
        value={tab}
        onChange={setTab}
        accessibilityLabel={t.sections}
        isFitted
      />
      {tab === 'month' ? (
        <MonthView />
      ) : tab === 'recovery' ? (
        <RecoveryView overview={overview.data} />
      ) : failed ? (
        <Card>
          <LoadError onRetry={() => void retry()} />
        </Card>
      ) : !week.data || !day || !overview.data ? (
        <>
          <Skeleton height={72} />
          <Skeleton height={380} round={radius.lg} />
        </>
      ) : tab === 'week' ? (
        <WeekView
          days={week.data}
          isPro={isPro}
          onOpen={(date) => {
            setPicked(date);
            setTab('today');
          }}
        />
      ) : (
        <>
          <WeekStrip
            days={week.data.map(({ date, status }) => ({ date: new Date(date), status }))}
            value={new Date(day.date)}
            onChange={setPicked}
            accessibilityLabel={t.weekStrip}
          />
          <WorkoutCard day={day} />
          {isToday ? (
            <Adjustment
              overview={overview.data}
              recovery={health.data?.at(-1)?.recovery}
              isPro={isPro}
            />
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ page: { gap: space.lg } });
