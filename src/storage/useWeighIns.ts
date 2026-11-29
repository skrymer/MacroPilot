import { useCallback, useEffect, useEffectEvent } from 'react';

import { useReviewingWritten } from './ReviewingStoreContext';
import { useReading } from './useReading';
import { useWeighInStore } from './WeighInStoreContext';

/**
 * The user's weigh-ins, oldest first, read each time the screen is come to, again when asked, and
 * again when a save lands, which can be after the screen was come back to.
 */
export function useWeighIns() {
  const store = useWeighInStore();
  const written = useReviewingWritten();
  const list = useCallback(() => store.list(), [store]);
  const { found: weighIns, readAgain } = useReading(list);
  const readItAgain = useEffectEvent(() => void readAgain());
  useEffect(() => {
    if (written > 0) readItAgain();
  }, [written]);
  return { weighIns, readAgain };
}
