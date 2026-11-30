import { useCallback } from 'react';

import { ADAPTIVE_WINDOW_DAYS } from '@/domain/adaptive';
import { daysBefore } from '@/domain/day';

import { useEntryStore } from './EntryStoreContext';
import { useReading } from './useReading';

/**
 * The entries a review dated `today`, as `2026-11-28`, would read from its Adaptive Window: their days
 * and calories, from the window's first day on.
 */
export function useWindowEntries(today: string) {
  const store = useEntryStore();
  const list = useCallback(
    () => store.listCaloriesFrom(daysBefore(today, ADAPTIVE_WINDOW_DAYS)),
    [store, today],
  );
  const { found: entries, readAgain } = useReading(list);
  return { entries, readAgain };
}
