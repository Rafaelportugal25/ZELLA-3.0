import type { TrainingSlot, TrainingTime } from '@/types/models';

import { copy } from './copy';

const t = copy.schedule;

export const WEEK = [1, 2, 3, 4, 5, 6, 7] as const;
export const MAX_SLOTS = 10;

/** Ready answers. Any other hour can be typed. */
export const PERIODS = {
  dawn: ['05:00', '08:00'],
  morning: ['08:00', '11:00'],
  lunch: ['11:00', '14:00'],
  afternoon: ['14:00', '18:00'],
  evening: ['18:00', '22:00'],
} as const;
export type PeriodId = keyof typeof PERIODS;
export const PERIOD_IDS = Object.keys(PERIODS) as PeriodId[];

export const emptySlot = (): TrainingSlot => ({ days: [], from: '', to: '' });
export const isEmptySlot = ({ days, from, to }: TrainingSlot) => days.length === 0 && !from && !to;

export const periodOf = ({ from, to }: TrainingSlot) =>
  PERIOD_IDS.find((id) => PERIODS[id][0] === from && PERIODS[id][1] === to);

const HOUR = /^([01]\d|2[0-3]):[0-5]\d$/;
/** Two real hours, the first one earlier. */
export const hasHours = ({ from, to }: TrainingSlot) =>
  HOUR.test(from) && HOUR.test(to) && from < to;
export const isSlot = (slot: TrainingSlot) => slot.days.length > 0 && hasHours(slot);

const listed = (items: string[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} e ${items.at(-1)}`;

/** "Ter e Qui", or "Seg a Sex" for three days or more in a row. */
export function daysText(days: number[]): string {
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.length === WEEK.length) return t.everyDay;
  const [first, last] = [sorted[0], sorted[sorted.length - 1]];
  return sorted.length > 2 && last - first === sorted.length - 1
    ? t.range(t.days[first - 1], t.days[last - 1])
    : listed(sorted.map((day) => t.days[day - 1]));
}
export const hoursText = ({ from, to }: TrainingSlot) => t.hours(from, to);

/** Everything that was started is finished, and there is at least one. */
export const isSchedule = (slots: TrainingSlot[]) => {
  const started = slots.filter((slot) => !isEmptySlot(slot));
  return started.length > 0 && started.every(isSlot);
};
/** What to save, with the parts of the day that follow from it. */
export const scheduleChanges = (slots: TrainingSlot[]) => {
  const schedule = slots.filter(isSlot);
  return { schedule, times: timesOf(schedule) };
};

const WORKDAYS = [1, 2, 3, 4, 5];
const FROM_TIME: Record<TrainingTime, TrainingSlot> = {
  early: { days: WORKDAYS, from: PERIODS.dawn[0], to: PERIODS.dawn[1] },
  lunch: { days: WORKDAYS, from: PERIODS.lunch[0], to: PERIODS.lunch[1] },
  afternoon: { days: WORKDAYS, from: PERIODS.afternoon[0], to: PERIODS.afternoon[1] },
  evening: { days: WORKDAYS, from: PERIODS.evening[0], to: PERIODS.evening[1] },
  weekend: { days: [6, 7], from: PERIODS.morning[0], to: PERIODS.morning[1] },
};
/** Where to start from for who only told the parts of the day, before there were hours. */
export const scheduleOf = (me: { schedule?: TrainingSlot[]; times: TrainingTime[] }) =>
  me.schedule?.length ? me.schedule : me.times.map((time) => FROM_TIME[time]);

const minutesOf = (text: string) => Number(text.slice(0, 2)) * 60 + Number(text.slice(3));
/** Parts of the day, in minutes. */
const PARTS: [TrainingTime, from: number, to: number][] = [
  ['early', 0, 660],
  ['lunch', 660, 840],
  ['afternoon', 840, 1080],
  ['evening', 1080, 1440],
];
const ENOUGH = 60;

/** The parts of the day that the others see and the plan uses. The exact hours stay private. */
export function timesOf(slots: TrainingSlot[]): TrainingTime[] {
  const found = new Set<TrainingTime>();
  for (const { days, from, to } of slots) {
    if (days.some((day) => day > 5)) found.add('weekend');
    if (days.every((day) => day > 5)) continue;
    const [start, end] = [minutesOf(from), minutesOf(to)];
    for (const [time, first, last] of PARTS) {
      const shared = Math.min(end, last) - Math.max(start, first);
      if ((start >= first && start < last) || shared >= ENOUGH) found.add(time);
    }
  }
  return [...found];
}
