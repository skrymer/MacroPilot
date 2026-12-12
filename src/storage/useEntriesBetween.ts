import { useCallback } from 'react';

import { useEntryStore } from './EntryStoreContext';
import { useReading } from './useReading';

/** The entries dated `from` to `to`, as `2026-11-28`, both kept, read as `useReading` reads. */
export function useEntriesBetween(from: string, to: string) {
  const store = useEntryStore();
  const list = useCallback(() => store.listBetween(from, to), [store, from, to]);
  const { found: entries, readAgain } = useReading(list);
  return { entries, readAgain };
}
