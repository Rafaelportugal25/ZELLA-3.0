import { subDays } from 'date-fns';

import { sports } from '@/data/sports';
import { cities } from '@/data/places';
import { copy } from '@/lib/copy';
import { formatNumber } from '@/lib/format';
import { myNumbers } from '@/lib/pulse';
import type { PulseView, Quote } from '@/services/types';
import type { CityId, SportId } from '@/types/models';

import type { World } from './world';

const t = copy.pulse.quotes;

export function buildPulse(
  { me, activities, events, viewEvent, seed }: World,
  now: Date,
  trends: Record<CityId, { sport: SportId; change: number }[]>,
): PulseView {
  const mine = myNumbers(
    activities.filter((a) => a.userId === me.id),
    now,
  );

  const fill = (e: { goingCount: number; capacity: number }) => e.goingCount / e.capacity;
  const sellingOut = events
    .filter((e) => e.lots.some((lot) => lot.price > 0))
    .filter((e) => new Date(e.startsAt) > subDays(now, 1))
    .sort((a, b) => fill(b) - fill(a))
    .slice(0, 4)
    .map(viewEvent);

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
  if (mine.pace) quotes.push(mine.pace);

  return {
    quotes,
    sellingOut,
    trends: trends[me.city],
    week: mine.week,
    previousWeek: mine.previousWeek,
    news: seed.news,
  };
}
