import { useEffect, useEffectEvent } from 'react';

import { useReviewingWritten } from './ReviewingStoreContext';
import { useReading } from './useReading';

/**
 * `useReading` of a table a `ReviewingStore` writes: read again also when one of its saves lands,
 * which can be after the screen was come back to from the form that made it.
 */
export function useSavedReading<Row>(list: () => Promise<Row[]>) {
  const written = useReviewingWritten();
  const reading = useReading(list);
  const readItAgain = useEffectEvent(() => void reading.readAgain());
  useEffect(() => {
    if (written > 0) readItAgain();
  }, [written]);
  return reading;
}
