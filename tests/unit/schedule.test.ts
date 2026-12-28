import { formatHours, formatSteps } from '@/lib/format';
import { statLabel } from '@/lib/profile';
import {
  daysText,
  emptySlot,
  isSchedule,
  isSlot,
  scheduleChanges,
  scheduleOf,
  timesOf,
} from '@/lib/schedule';
import { TrainingTime } from '@/types/models';

const slot = (days: number[], from: string, to: string) => ({ days, from, to });

describe('hours to train', () => {
  it('names the days', () => {
    expect(daysText([4, 2])).toBe('Ter e Qui');
    expect(daysText([5])).toBe('Sex');
    expect(daysText([1, 2, 3, 4, 5])).toBe('Seg a Sex');
    expect(daysText([1, 3, 5])).toBe('Seg, Qua e Sex');
    expect(daysText([1, 2, 3, 4, 5, 6, 7])).toBe('Todos os dias');
  });
  it('needs days and two real hours in order', () => {
    expect(isSlot(slot([2], '14:00', '16:00'))).toBe(true);
    for (const wrong of [
      slot([], '14:00', '16:00'),
      slot([2], '16:00', '14:00'),
      slot([2], '14:00', '14:00'),
      slot([2], '14:00', '24:00'),
      slot([2], '14:0', '16:00'),
    ]) {
      expect(isSlot(wrong)).toBe(false);
    }
    expect(isSchedule([])).toBe(false);
    expect(isSchedule([emptySlot()])).toBe(false);
    expect(isSchedule([slot([2], '14:00', '16:00'), emptySlot()])).toBe(true);
    expect(isSchedule([slot([2], '14:00', '16:00'), slot([3], '', '')])).toBe(false);
  });
  it('tells the others only the part of the day', () => {
    expect(timesOf([slot([2, 4], '14:00', '16:00')])).toEqual(['afternoon']);
    expect(timesOf([slot([2], '06:00', '07:00')])).toEqual(['early']);
    expect(timesOf([slot([6], '06:00', '07:00')])).toEqual(['weekend']);
    expect(timesOf([slot([5, 6], '18:00', '20:00')])).toEqual(['weekend', 'evening']);
    expect(timesOf([slot([1], '17:30', '18:15')])).toEqual(['afternoon']);
    expect(timesOf([slot([1], '10:30', '15:00')])).toEqual(['early', 'lunch', 'afternoon']);
    expect(timesOf([slot([1], '00:00', '00:30')])).toEqual(['early']);
  });
  it('starts from the parts of the day of who has no hours yet, without changing them', () => {
    for (const time of TrainingTime.options) {
      expect(scheduleChanges(scheduleOf({ times: [time] })).times).toEqual([time]);
    }
    const mine = [slot([2], '14:00', '16:00')];
    expect(scheduleOf({ schedule: mine, times: ['early'] })).toBe(mine);
  });
});

it('numbers of the profile stay short and right', () => {
  expect([0, 9999, 12_400, 999_499, 999_500].map(formatSteps)).toEqual([
    '0',
    '9.999',
    '12 mil',
    '999 mil',
    '1,0 mi',
  ]);
  expect([0, 0.5, 1, 12.3, 240.4].map(formatHours)).toEqual(['0', '0,5', '1', '12,3', '240']);
  expect([0, 1, 2].map((n) => statLabel('workouts', n))).toEqual(['Treinos', 'Treino', 'Treinos']);
  expect(statLabel('hours', 0.5)).toBe('Hora');
});
