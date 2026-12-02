const MS_PER_MINUTE = 60_000;

const MS_PER_DAY = 86_400_000;

/** Whole days from one date to another, both as `2026-11-24`. */
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / MS_PER_DAY);

export const DAYS_A_WEEK = 7;

/** The date `days` later, both as `2026-11-24`. */
export const daysAfter = (day: string, days: number) => daysBefore(day, -days);

/** Which of the two days an Entry can be logged on it is for. */
export type LogDay = 'today' | 'tomorrow';

/** The date a `LogDay` is, from `today`, both as `2026-11-24`. */
export const dateOf = (day: LogDay, today: string) =>
  day === 'tomorrow' ? daysAfter(today, 1) : today;

/** Which `LogDay` an Entry's `day` is, from `today`: later than today is tomorrow. */
export const logDayOf = (day: string, today: string): LogDay =>
  day > today ? 'tomorrow' : 'today';

/** The date `days` earlier, both as `2026-11-24`. */
export function daysBefore(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) - days * MS_PER_DAY).toISOString().slice(0, 10);
}

/**
 * The same date `years` earlier, both as `2026-11-24`. A 29 February lands on the 28th in a year
 * without one.
 */
export function yearsBefore(day: string, years: number): string {
  const year = Number(day.slice(0, 4)) - years;
  const leap = new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1;
  const monthDay = day.slice(5) === '02-29' && !leap ? '02-28' : day.slice(5);
  return `${year}-${monthDay}`;
}

/** The date a phone shows at `now`, as `2026-11-24`, with its clock so many minutes ahead of UTC then. */
export function dayOf(now: number, utcOffsetMinutes: number): string {
  return new Date(now + utcOffsetMinutes * MS_PER_MINUTE).toISOString().slice(0, 10);
}
