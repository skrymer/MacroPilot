import { daysBefore } from './day';
import type { WeighIn } from './weighIn';

/** One day of the Weight Timeline (CONTEXT.md). */
export type TimelineDay = { day: string };

/** The Weight Timeline over `daysShown` days ending `today`, as `2026-12-10` (CONTEXT.md). */
export function weightTimeline(
  _weighIns: readonly WeighIn[],
  today: string,
  daysShown: number,
): TimelineDay[] {
  return Array.from({ length: daysShown }, (_, i) => ({
    day: daysBefore(today, daysShown - 1 - i),
  }));
}
