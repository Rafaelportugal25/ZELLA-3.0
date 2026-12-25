import { addDays, differenceInCalendarDays, isSameDay, isValid, parse } from 'date-fns';

import type { EventView } from '@/services';
import type { EventLot, Level, SportEvent, SportId } from '@/types/models';

import { copy } from './copy';
import { formatPrice } from './format';
import { createRandom } from './random';

export type DistanceBand = 'any' | 'short' | 'medium' | 'long';
export type PriceBand = 'any' | 'free' | 'upTo100' | 'upTo200';

export interface EventFilters {
  sport: SportId | null;
  /** Any time inside the chosen day. */
  day: Date | null;
  distance: DistanceBand;
  price: PriceBand;
  level: Level | 'any';
  connectionsOnly: boolean;
}

export const NO_FILTERS: EventFilters = {
  sport: null,
  day: null,
  distance: 'any',
  price: 'any',
  level: 'any',
  connectionsOnly: false,
};

/** Filters that live in the sheet, for the badge on its button. */
export const extraFilterCount = ({ distance, price, level, connectionsOnly }: EventFilters) =>
  [distance !== 'any', price !== 'any', level !== 'any', connectionsOnly].filter(Boolean).length;

/** "9 km de subida" → 9. Null when the event is not measured in kilometres. */
export function kmOf(distance: string | undefined): number | null {
  const match = distance?.match(/(\d+(?:,\d+)?) km/);
  return match ? Number(match[1].replace(',', '.')) : null;
}

/** The lot on sale now: the first one that is not sold out. */
export const openLot = (event: Pick<SportEvent, 'lots'>): EventLot =>
  event.lots.find((lot) => !lot.soldOut) ?? event.lots[event.lots.length - 1];

export const priceText = (price: number) => (price === 0 ? copy.events.free : formatPrice(price));

const IN_DISTANCE: Record<DistanceBand, (km: number | null) => boolean> = {
  any: () => true,
  short: (km) => km !== null && km <= 10,
  medium: (km) => km !== null && km > 10 && km <= 25,
  long: (km) => km !== null && km > 25,
};
const MAX_PRICE: Record<PriceBand, number> = {
  any: Infinity,
  free: 0,
  upTo100: 100,
  upTo200: 200,
};

export const filterEvents = (events: EventView[], filters: EventFilters): EventView[] =>
  events.filter(
    (event) =>
      (!filters.sport || event.sport === filters.sport) &&
      (!filters.day || isSameDay(new Date(event.startsAt), filters.day)) &&
      IN_DISTANCE[filters.distance](kmOf(event.distance)) &&
      openLot(event).price <= MAX_PRICE[filters.price] &&
      (filters.level === 'any' || event.level === 'all' || event.level === filters.level) &&
      (!filters.connectionsOnly || event.connectionsGoing.length > 0),
  );

export type EventSection = 'week' | 'month' | 'quarter';

/** Next 7 days, next 30, then the rest. Empty sections are left out. */
export function eventSections(
  events: EventView[],
  now: Date,
): { id: EventSection; events: EventView[] }[] {
  const sectionOf = (event: EventView): EventSection => {
    const days = differenceInCalendarDays(new Date(event.startsAt), now);
    return days < 7 ? 'week' : days < 30 ? 'month' : 'quarter';
  };
  return (['week', 'month', 'quarter'] as const)
    .map((id) => ({ id, events: events.filter((event) => sectionOf(event) === id) }))
    .filter((section) => section.events.length > 0);
}

const HOUR = 3_600_000;
/** The door: from two hours before to two hours after, as in the server. */
export function isDoorOpen(
  { startsAt, endsAt }: Pick<SportEvent, 'startsAt' | 'endsAt'>,
  now: Date,
) {
  const start = new Date(startsAt).getTime();
  const end = endsAt ? new Date(endsAt).getTime() : start;
  return now.getTime() >= start - 2 * HOUR && now.getTime() <= end + 2 * HOUR;
}

/** What the main button of the event does now. */
export type EventStep =
  'going' | 'register' | 'waiting' | 'checkin' | 'confirmed' | 'done' | 'over';

export function eventStep(event: EventView, now: Date, isReal = false): EventStep {
  const startsAt = new Date(event.startsAt);
  if (event.checkedInAt) return 'done';
  const isOpen = isReal ? isDoorOpen(event, now) : isSameDay(startsAt, now);
  const isPast = isReal ? startsAt < now : differenceInCalendarDays(startsAt, now) < 0;
  if (isPast && !isOpen) return 'over';
  if (isReal && openLot(event).price > 0 && !event.canManage) {
    // In a paid event, paying is what confirms.
    const state = event.order?.state;
    if (state === 'processing' || state === 'refunding' || state === 'disputed') return 'waiting';
    if (!event.isGoing) return 'register';
  }
  if (!event.isGoing) return 'going';
  if (isOpen) return 'checkin';
  // Free events have no registration: saying "Eu vou" is enough.
  return openLot(event).price === 0 || event.registeredLotId || (isReal && event.canManage)
    ? 'confirmed'
    : 'register';
}

/** "Juliana e mais 23 conexões vão" */
export function goingText(connections: { name: string }[]): string {
  const [first] = connections;
  if (!first) return copy.events.noConnections;
  return copy.events.connectionsGoing(first.name.split(' ')[0], connections.length - 1);
}

/** Height of the course, in metres, along the way. It climbs `gain` in total. */
export function buildElevation(
  event: Pick<SportEvent, 'id' | 'elevationM' | 'uphill'>,
  points = 40,
) {
  const gain = event.elevationM ?? 0;
  const random = createRandom(`elevation:${event.id}`);
  const steps = Array.from({ length: points - 1 }, (_, i) => {
    const step = Math.sin((i / (points - 1)) * Math.PI * 5 + random.between(-0.6, 0.6));
    return event.uphill ? 0.6 + Math.abs(step) : step;
  });
  const climbed = steps.reduce((sum, step) => sum + Math.max(0, step), 0);
  let height = 0;
  const raw = [
    0,
    ...steps.map((step) => {
      height += (step * gain) / climbed;
      return height;
    }),
  ];
  const lowest = Math.min(...raw);
  return raw.map((value) => Math.round(value - lowest));
}

/** Weeks of a month, Monday first. Days of other months are null. */
export function monthWeeks(month: Date): (Date | null)[][] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const before = (first.getDay() + 6) % 7;
  const cells = Array.from({ length: Math.ceil((before + count) / 7) * 7 }, (_, i) =>
    i < before || i >= before + count ? null : addDays(first, i - before),
  );
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

/** Adds the colon while the person types: "0630" becomes "06:30". */
export const maskTime = (text: string) => {
  const digits = text.replace(/\D/g, '').slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
};

/** The day with the time of "HH:mm", or null when it is not a real time. */
export function withTime(day: Date, text: string): Date | null {
  if (!/^\d{2}:\d{2}$/.test(text)) return null;
  const date = parse(text, 'HH:mm', day);
  return isValid(date) ? date : null;
}
