import AsyncStorage from '@react-native-async-storage/async-storage';

import { buildSplits } from '@/lib/activity';
import { copy } from '@/lib/copy';
import { formErrors, LoginForm, NewPasswordForm, SignupForm } from '@/lib/auth-forms';
import { mix } from '@/lib/color';
import { formatDay, formatTime, maskDate, parseFutureDate, timeAgo } from '@/lib/dates';
import { formatDuration, formatPrice } from '@/lib/format';
import { activityMetrics, distanceText } from '@/lib/metrics';
import { createRandom } from '@/lib/random';
import { streakDays, tierFor } from '@/lib/scoring';
import { createPersisted } from '@/store/persisted';
import type { Activity } from '@/types/models';

it('formats the Brazilian way', () => {
  expect(formatDay(new Date(2025, 9, 18))).toBe('sáb, 18 de out');
  expect(formatTime(new Date(2025, 9, 18, 6, 30))).toBe('06:30');
  expect(formatPrice(29.9)).toBe('R$ 29,90');
  expect(formatDuration(2538)).toBe('42:18');
  expect(formatDuration(3725)).toBe('1:02:05');
  expect(formatDuration(59.7)).toBe('1:00');
});

it('tells how long ago', () => {
  const now = new Date(2026, 9, 18, 9, 0);
  expect(timeAgo(new Date(2026, 9, 18, 8, 59, 40), now)).toBe('agora');
  expect(timeAgo(new Date(2026, 9, 18, 8, 55), now)).toBe('há 5 min');
  expect(timeAgo(new Date(2026, 9, 18, 7, 0), now)).toBe('há 2 h');
  expect(timeAgo(new Date(2026, 9, 17, 23, 0), now)).toBe('ontem');
  expect(timeAgo(new Date(2026, 9, 15, 9, 0), now)).toBe('há 3 dias');
  expect(timeAgo(new Date(2026, 9, 3, 9, 0), now)).toBe('sáb, 3 de out');
});

it('counts the streak until today or yesterday', () => {
  const now = new Date(2026, 9, 18, 9);
  const day = (n: number) => ({ startedAt: new Date(2026, 9, 18 - n, 7).toISOString() });
  expect(streakDays([], now)).toBe(0);
  expect(streakDays([day(1), day(2)], now)).toBe(2);
  expect(streakDays([day(0), day(0), day(1)], now)).toBe(2);
  expect(streakDays([day(2), day(3)], now)).toBe(0);
});

it('places athletes in tiers', () => {
  expect(tierFor(0).tier).toBe('bronze');
  expect(tierFor(999).tier).toBe('bronze');
  expect(tierFor(3000)).toMatchObject({ tier: 'gold', progress: 0 });
  expect(tierFor(9000)).toMatchObject({ tier: 'elite', next: null, progress: 1 });
});

it('random is stable and stays in range', () => {
  const values = Array.from({ length: 500 }, () => createRandom('x').int(1, 6));
  expect(new Set(values).size).toBe(1);
  const random = createRandom(7);
  const rolls = Array.from({ length: 500 }, () => random.int(1, 6));
  expect([Math.min(...rolls), Math.max(...rolls)]).toEqual([1, 6]);
  expect(new Set(createRandom(1).sample([1, 2, 3], 5)).size).toBe(3);
});

it('reads typed dates and refuses impossible or past ones', () => {
  const now = new Date(2026, 9, 18, 9);
  expect(maskDate('1')).toBe('1');
  expect(maskDate('1810')).toBe('18/10');
  expect(maskDate('18/10/20279')).toBe('18/10/2027');
  expect(parseFutureDate('19/10/2026', now)).toEqual(new Date(2026, 9, 19));
  for (const bad of ['18/10/2026', '31/02/2027', '01/01/2030', '1/1/2027', '']) {
    expect(parseFutureDate(bad, now)).toBeNull();
  }
});

it('validates the login and signup forms', () => {
  expect(formErrors(LoginForm, { email: ' Nina@Example.com ', password: '12345678' })).toEqual({});
  expect(LoginForm.parse({ email: ' Nina@Example.com ', password: '12345678' }).email).toBe(
    'nina@example.com',
  );
  const empty = {
    name: ' ',
    email: 'x',
    birthDate: '31/02/1990',
    password: 'curta-e-1',
    terms: false,
  };
  expect(Object.keys(formErrors(SignupForm, empty)).sort()).toEqual([
    'birthDate',
    'email',
    'name',
    'password',
    'terms',
  ]);
  const filled = {
    name: 'Nina',
    email: 'n@x.com',
    birthDate: '25/03/1994',
    password: 'maré-alta-2026',
    terms: true,
  };
  expect(SignupForm.parse(filled).birthDate).toBe('1994-03-25');
  expect(
    formErrors(NewPasswordForm, { current: '', next: 'maré-alta-2026', repeat: 'maré-alta-20' }),
  ).toEqual({
    repeat: copy.auth.errors.repeat,
  });
  expect(formErrors(SignupForm, { ...filled, password: 'senha1234567', name: 'Equipe ZELLA' })).toEqual(
    {
      password: copy.errors.weak_password,
      name: copy.errors.name_reserved,
    },
  );
  // One short of twelve.
  expect(formErrors(SignupForm, { ...filled, password: 'mare-alta-9' })).toEqual({
    password: copy.auth.errors.password,
  });
  // The server refuses both, so the form says why first.
  for (const password of ['maré-alta-nove', '73915-2846-55', 'éãõç-7391-2026'])
    expect(formErrors(SignupForm, { ...filled, password })).toEqual({
      password: copy.auth.errors.passwordMix,
    });
});

it('mixes colors', () => {
  expect(mix('#000000', '#FFFFFF', 0.5)).toBe('#808080');
  expect(mix('#0A0B0C', '#FFFFFF', 0)).toBe('#0a0b0c');
});

it('workouts in miles', () => {
  const run = { sport: 'run', durationSec: 3000, distanceKm: 10 } as Activity;
  const pace = activityMetrics(run, 'mi').find(({ id }) => id === 'pace')!;
  expect(`${pace.value} ${pace.unit}`).toBe('8:03 /mi');
  expect(distanceText(run, 'km')).toBe('10,0 km');
  expect(distanceText(run, 'mi')).toBe('6,2 mi');
  expect(distanceText({ ...run, sport: 'swim', distanceKm: 1.5 }, 'mi')).toBe('1.500 m');
  const splits = buildSplits({ ...run, id: 'a' }, 'mi');
  expect(splits).toHaveLength(7);
  expect(splits.reduce((sum, { durationSec }) => sum + durationSec, 0)).toBe(3000);
});

it('a broken saved file does not hold the app: it opens with the initial value', async () => {
  await AsyncStorage.setItem('zella.broken', '{"state":{"cou');
  const store = createPersisted('broken', { count: 1 });
  await store.persist.rehydrate();
  expect(store.persist.hasHydrated()).toBe(true);
  expect(store.getState()).toEqual({ count: 1 });
});
