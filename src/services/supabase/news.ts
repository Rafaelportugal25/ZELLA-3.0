import { subDays } from 'date-fns';

import { cities } from '@/data/places';
import { sports } from '@/data/sports';
import { copy } from '@/lib/copy';
import { formatNumber } from '@/lib/format';
import { myNumbers } from '@/lib/pulse';
import type { NewsService, Quote } from '@/services/types';

import { myActivities } from './activity';
import { load } from './client';
import { loadMe } from './user';
import { News, Pulse } from './views';

const t = copy.pulse.quotes;
const DAYS = 60;

export const news: NewsService = {
  // Only what was counted. A quiet city has a short Pulse, never an invented one.
  pulse: async () => {
    const now = new Date();
    const [me, pulse, activities] = await Promise.all([
      loadMe(),
      load(Pulse, 'pulse'),
      myActivities(subDays(now, DAYS)),
    ]);
    const { pace, ...weeks } = myNumbers(activities, now);
    const quotes: Quote[] = [
      ...pulse.sellingOut.slice(0, 2).map((event) => ({
        id: event.id,
        label: event.name,
        value: t.filled(formatNumber((event.goingCount / event.capacity) * 100)),
      })),
      ...pulse.trends.slice(0, 3).map(({ sport, change }): Quote => ({
        id: sport,
        label: sports[sport].name,
        value: t.inCity(cities[me.city].name),
        change: {
          text: `${formatNumber(Math.abs(change))}%`,
          direction: change < 0 ? 'down' : 'up',
          isGood: change >= 0,
        },
      })),
      ...(pace ? [pace] : []),
    ];
    return { ...pulse, ...weeks, quotes };
  },
  list: async () => (await load(Pulse, 'pulse')).news,
  byId: (id) => load(News, 'get_news', { id }),
};
