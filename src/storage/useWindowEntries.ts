import { ADAPTIVE_WINDOW_DAYS } from '@/domain/adaptive';
import { daysBefore } from '@/domain/day';

import { useCaloriesFrom } from './useCaloriesFrom';

/**
 * The entries a review dated `today`, as `2026-11-28`, would read from its Adaptive Window: their days
 * and calories, from the window's first day on.
 */
export const useWindowEntries = (today: string) =>
  useCaloriesFrom(daysBefore(today, ADAPTIVE_WINDOW_DAYS));
