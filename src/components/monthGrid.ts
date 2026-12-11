import { DAYS_A_WEEK, daysAfter, daysBefore } from '@/domain/day';

/** The month of `day`, as `2026-11` for `2026-11-24`. */
export const monthOf = (day: string) => day.slice(0, 7);

/** The month `by` months after `month`, as `2026-11`; before it for a `by` under 0. */
export function monthAfter(month: string, by: number): string {
  const date = new Date(`${month}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + by);
  return date.toISOString().slice(0, 7);
}

/**
 * The six weeks, Monday first, that a month's calendar shows, as `2026-11-30`, for `month` as
 * `2026-12`.
 */
export function monthGrid(month: string): string[] {
  const first = `${month}-01`;
  // Sunday is 0 to the date, and last in a week that starts on Monday.
  const sinceMonday = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const start = daysBefore(first, sinceMonday);
  return Array.from({ length: 6 * DAYS_A_WEEK }, (_, n) => daysAfter(start, n));
}
