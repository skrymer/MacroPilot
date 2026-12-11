import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { useAsk } from './AskContext';

/**
 * Deletes one thing at a time, asked about first, until `onDeleted` has shown it gone. One whose
 * `remove` rejects says `failed` until the next is asked about or the page is left.
 */
export function useDelete<Item extends { id: number | string }>({
  question,
  remove,
  failed,
  onDeleted,
}: {
  /** What the system's question says of the one asked about. */
  question: (item: Item) => { title: string; message: string };
  remove: (item: Item) => Promise<void>;
  failed: string;
  onDeleted: () => Promise<void>;
}) {
  const ask = useAsk();
  const busy = useRef(false);
  const [fault, setFault] = useState<{ id: Item['id'] }>();
  // What stopped it may be gone by the time the page is come back to.
  useFocusEffect(useCallback(() => () => setFault(undefined), []));
  const begin = async (item: Item) => {
    if (busy.current) return;
    busy.current = true;
    setFault(undefined);
    try {
      if (await ask.ask({ ...question(item), loses: 'Delete' })) {
        await remove(item);
        await onDeleted();
      }
    } catch {
      setFault({ id: item.id });
    }
    busy.current = false;
  };
  /** Why the one of that id is still there, or undefined. */
  const faultOn = (id: Item['id']) => (fault?.id === id ? failed : undefined);
  return { begin, fault, faultOn };
}
