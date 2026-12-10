import type { TimelineDay } from '@/domain/timeline';

import { whole } from './figures';

/**
 * The Weight Timeline's days, oldest first, laid out in a box of `width` by `height` dp with `inset`
 * at each end: which day a tap at `x` dp is nearest, by index.
 */
export function timelinePlot(
  days: readonly TimelineDay[],
  { width, inset }: { width: number; height: number; inset: number },
): { nearest: (x: number) => number } {
  const step = (width - 2 * inset) / (days.length - 1);
  const last = days.length - 1;
  return { nearest: (x) => Math.min(Math.max(whole((x - inset) / step), 0), last) };
}
