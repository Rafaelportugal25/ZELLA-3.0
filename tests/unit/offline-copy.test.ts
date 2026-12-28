import { withoutPrivate } from '@/lib/offline-copy';

it('the copy of the phone has no health, no hours of training and no route', () => {
  const saved = withoutPrivate({
    me: { name: 'Ana', schedule: [{ days: [1], from: '06:00', to: '07:00' }], times: ['early'] },
    pages: [
      [{ activity: { title: 'Corrida', distanceKm: 5, avgHr: 150, maxHr: 180, calories: 400 } }],
    ],
    day: { recovery: 40, hrv: 60, sleepHours: 5, workout: { title: 'Leve' } },
    activity: { route: [[-22.9, -43.2, 0]] },
  });
  expect(saved).toEqual({
    me: { name: 'Ana' },
    pages: [[{ activity: { title: 'Corrida', distanceKm: 5 } }]],
    day: { workout: { title: 'Leve' } },
    activity: {},
  });
  expect(withoutPrivate(undefined)).toBeNull();
});
