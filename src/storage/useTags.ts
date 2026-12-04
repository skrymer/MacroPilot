import { useCallback } from 'react';

import { useReading } from './useReading';
import { useTagStore } from './TagStoreContext';

/** The user's Tags with their counts, read each time the screen is come to, and again when asked. */
export function useTags() {
  const store = useTagStore();
  const list = useCallback(() => store.list(), [store]);
  const { found: tags, ...reading } = useReading(list);
  return { tags, ...reading };
}
