import { differenceInCalendarDays, subDays } from 'date-fns';

import { sports } from '@/data/sports';
import { cities } from '@/data/places';
import { copy } from '@/lib/copy';
import { formatDuration, formatNumber } from '@/lib/format';
import type { PulseView, Quote, WeekTotals } from '@/services/types';
import type { Activity, CityId, SportId } from '@/types/models';

import type { World } from './world';

const t = copy.pulse.quotes;

const totals = (activities: Activity[]): WeekTotals => ({
  km: activities.reduce((sum, a) => sum + (a.distanceKm ?? 0), 0),
  hours: activities.reduce((sum, a) => sum + a.durationSec / 3600, 0),
  workouts: activities.length,
});

export function buildPulse(
  { me, activities, events, viewEvent, seed }: World,
  now: Date,
  trends: Record<CityId, { sport: SportId; change: number }[]>,
): PulseView {
  const mine = activities.filter((a) => a.userId === me.id);
  const between = (from: number, to: number) =>
    mine.filter((a) => {
      const days = differenceInCalendarDays(now, new Date(a.startedAt));
      return days >= from && days < to;
    });

  const fill = (e: { goingCount: number; capacity: number }) => e.goingCount / e.capacity;
  const sellingOut = events
    .filter((e) => e.lots.some((lot) => lot.price > 0))
    .filter((e) => new Date(e.startsAt) > subDays(now, 1))
    .sort((a, b) => fill(b) - fill(a))
    .slice(0, 4)
    .map(viewEvent);

  const pace = (list: Activity[]) => {
    const sum = totals(list.filter((a) => a.sport === 'run'));
    return sum.km > 0 ? (sum.hours * 3600) / sum.km : null;
  };
  const current = pace(between(0, 30));
  const before = pace(between(30, 60));

  const biggest = events
    .filter((e) => e.sport === 'run' && e.city === me.city)
    .reduce((a, b) => (b.goingCount > a.goingCount ? b : a));
  const percent = (sport: SportId, city: CityId): Quote => {
    const change = trends[city].find((row) => row.sport === sport)?.change ?? 0;
    return {
      id: `${sport}-${city}`,
      label: sports[sport].name,
      value: t.inCity(cities[city].name),
      change: {
        text: `${formatNumber(Math.abs(change))}%`,
        direction: change < 0 ? 'down' : 'up',
        isGood: change >= 0,
      },
    };
  };

  const quotes: Quote[] = [
    {
      id: biggest.id,
      label: biggest.name,
      value: t.entries(formatNumber(biggest.goingCount)),
      change: { text: '12%', direction: 'up', isGood: true },
    },
    {
      id: sellingOut[0].id,
      label: sellingOut[0].name,
      value: t.filled(formatNumber(fill(sellingOut[0]) * 100)),
    },
    percent('beach_tennis', 'sp'),
    percent('hyrox', 'rj'),
  ];
  if (current) {
    const change = before ? Math.round(current - before) : 0;
    quotes.push({
      id: 'my-pace',
      label: t.myPace,
      value: `${formatDuration(current)} /km`,
      change: change
        ? {
            text: formatDuration(Math.abs(change)),
            direction: change < 0 ? 'down' : 'up',
            // A lower pace is a faster one.
            isGood: change < 0,
          }
        : undefined,
    });
  }

  return {
    quotes,
    sellingOut,
    trends: trends[me.city],
    week: totals(between(0, 7)),
    previousWeek: totals(between(7, 14)),
    news: seed.news,
  };
}
