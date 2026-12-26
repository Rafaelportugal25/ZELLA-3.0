import type { Community, Level, NewEvent, SportId } from '@/types/models';

import { copy } from './copy';
import { parseFutureDate } from './dates';
import { withTime } from './events';
import { isFreeName } from './names';

const e = copy.eventForm.errors;

export interface EventForm {
  community: Community;
  name: string;
  sport: SportId;
  level: Level | 'all';
  date: string;
  time: string;
  venue: string;
  neighborhood: string;
  /** Kilometres. */
  distance: string;
  capacity: string;
  price: string;
  description: string;
}
export type EventFormErrors = Partial<Record<keyof EventForm, string>>;

export const emptyEvent = (community: Community): EventForm => ({
  community,
  name: '',
  sport: community.sports[0],
  level: 'all',
  date: '',
  time: '',
  venue: '',
  neighborhood: community.neighborhood,
  distance: '',
  capacity: '30',
  price: '',
  description: '',
});

/** Checks the form and builds the event. `event` is null while something is wrong. */
export function readEvent(
  form: EventForm,
  now = new Date(),
  /** Reais. A price below it, other than zero, is refused. */
  minPrice = 0,
): { errors: EventFormErrors; event: NewEvent | null } {
  const errors: EventFormErrors = {};
  const [name, venue, description] = [form.name.trim(), form.venue.trim(), form.description.trim()];
  const day = parseFutureDate(form.date, now);
  const startsAt = withTime(day ?? now, form.time);
  const capacity = Number(form.capacity);
  if (name.length < 3) errors.name = e.name;
  else if (!isFreeName(name, 'group')) errors.name = copy.errors.name_reserved;
  if (!day) errors.date = e.date;
  if (!startsAt) errors.time = e.time;
  if (!venue) errors.venue = e.venue;
  if (!(capacity >= 2 && capacity <= 10_000)) errors.capacity = e.capacity;
  if (!description) errors.description = e.description;
  const price = Number(form.price);
  if (price > 0 && price < minPrice) errors.price = e.price;
  if (!startsAt || Object.keys(errors).length > 0) return { errors, event: null };
  return {
    errors,
    event: {
      name,
      venue,
      description,
      capacity,
      sport: form.sport,
      level: form.level,
      neighborhood: form.neighborhood,
      startsAt: startsAt.toISOString(),
      distance: Number(form.distance.replace(',', '.')) ? `${form.distance} km` : undefined,
      communityId: form.community.id,
      price,
    },
  };
}
