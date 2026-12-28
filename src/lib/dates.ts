import {
  addDays,
  differenceInCalendarDays,
  differenceInHours,
  differenceInMinutes,
  differenceInYears,
  format,
  isValid,
  parse,
  set,
} from 'date-fns';
import { ptBR } from 'date-fns/locale';

const inPtBr = (date: Date | string, pattern: string) =>
  format(new Date(date), pattern, { locale: ptBR });

// date-fns abbreviates Saturday without the accent.
const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

/** "sáb, 18 de out" */
export const formatDay = (date: Date | string) =>
  `${WEEKDAYS[new Date(date).getDay()]}, ${inPtBr(date, "d 'de' MMM").replace('.', '')}`;

/** "sáb" */
export const shortWeekday = (date: Date) => WEEKDAYS[date.getDay()];

/** "06:30" */
export const formatTime = (date: Date | string) => inPtBr(date, 'HH:mm');

/** "outubro" */
/** "25 de dezembro de 2026" */
export const longDate = (date: Date | string) => inPtBr(date, "d 'de' MMMM 'de' yyyy");

export const monthName = (date: Date | string) => inPtBr(date, 'MMMM');

/** "agora", "há 5 min", "há 2 h", "ontem", "há 3 dias", then the date. */
export function timeAgo(date: Date | string, now = new Date()): string {
  const then = new Date(date);
  const minutes = differenceInMinutes(now, then);
  if (minutes < 1) return 'agora';
  if (minutes < 60) return `há ${minutes} min`;
  const days = differenceInCalendarDays(now, then);
  if (days === 0) return `há ${differenceInHours(now, then)} h`;
  if (days === 1) return 'ontem';
  if (days < 7) return `há ${days} dias`;
  return formatDay(then);
}

/** Day over a group of messages: "hoje", "ontem", then the date. */
export function relativeDay(date: Date | string, now = new Date()): string {
  const days = differenceInCalendarDays(now, new Date(date));
  return days === 0 ? 'hoje' : days === 1 ? 'ontem' : formatDay(date);
}

/** For the inbox: the time today, then "ontem", the weekday and the date. */
export function shortWhen(date: Date | string, now = new Date()): string {
  const days = differenceInCalendarDays(now, new Date(date));
  if (days === 0) return formatTime(date);
  if (days === 1) return 'ontem';
  return days < 7 ? shortWeekday(new Date(date)) : inPtBr(date, 'dd/MM');
}

/** Local date `days` away from `now`, at the given time. */
export const at = (now: Date, days: number, hours = 0, minutes = 0) =>
  set(addDays(now, days), { hours, minutes, seconds: 0, milliseconds: 0 });

/** Adds the slashes while the person types: "18102027" becomes "18/10/2027". */
export const maskDate = (text: string) => {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('/');
};

/** Reads dd/mm/yyyy. Null when it is not a real date between tomorrow and two years ahead. */
export function parseFutureDate(text: string, now = new Date()): Date | null {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(text)) return null;
  const date = parse(text, 'dd/MM/yyyy', at(now, 0));
  if (!isValid(date)) return null;
  const days = differenceInCalendarDays(date, now);
  return days >= 1 && days <= 730 ? date : null;
}

/** Reads dd/mm/yyyy. Null when it is not a real day of the last year, today included. */
export function parsePastDate(text: string, now = new Date()): Date | null {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(text)) return null;
  const date = parse(text, 'dd/MM/yyyy', at(now, 0));
  if (!isValid(date)) return null;
  const days = differenceInCalendarDays(now, date);
  return days >= 0 && days < 365 ? date : null;
}

/** "Outubro", with the year when it is another one. */
export const monthTitle = (month: Date) => {
  const name = monthName(month);
  const title = name[0].toUpperCase() + name.slice(1);
  return month.getFullYear() === new Date().getFullYear()
    ? title
    : `${title} de ${month.getFullYear()}`;
};

/** "12 mar 2027": for results, where the year matters. */
export const formatMonthDay = (date: Date | string) => inPtBr(date, 'd MMM yyyy').replace('.', '');

/** "mar 2027" */
export const formatMonth = (date: Date | string) => inPtBr(date, 'MMM yyyy').replace('.', '');

/** Reads dd/mm/yyyy as a day of the past, as yyyy-mm-dd. Null when it does not exist. */
export function parseBirthDate(text: string, now = new Date()): string | null {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(text)) return null;
  const date = parse(text, 'dd/MM/yyyy', at(now, 0));
  if (!isValid(date) || date > now || date.getFullYear() <= 1900) return null;
  return format(date, 'yyyy-MM-dd');
}

/** Whole years since yyyy-mm-dd. */
export const ageOn = (birthDate: string, now = new Date()) =>
  differenceInYears(now, parse(birthDate, 'yyyy-MM-dd', now));
