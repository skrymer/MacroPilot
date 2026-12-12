import { useCallback } from 'react';

import { useEntryStore } from './EntryStoreContext';
import { useReading } from './useReading';

/** The entries from `from`, as `2026-11-28`, on: their days and calories. */
export function useCaloriesFrom(from: string) {
  const store = useEntryStore();
  const list = useCallback(() => store.listCaloriesFrom(from), [store, from]);
  const { found: entries, readAgain } = useReading(list);
  return { entries, readAgain };
}
