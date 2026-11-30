import { useCallback } from 'react';

import { useChangedCardStore } from './ChangedCardStoreContext';
import { useReading } from './useReading';

/** The days of the reviews whose changed card was closed, and the way to close one. */
export function useClosedCards() {
  const store = useChangedCardStore();
  const list = useCallback(() => store.closed(), [store]);
  const { found: closed, readAgain } = useReading(list);
  const close = async (day: string) => {
    await store.close(day);
    await readAgain();
  };
  return { closed, close };
}
