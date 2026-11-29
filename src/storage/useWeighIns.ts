import { useCallback } from 'react';

import { useSavedReading } from './useSavedReading';
import { useWeighInStore } from './WeighInStoreContext';

/**
 * The user's weigh-ins, oldest first, read each time the screen is come to, again when asked, and
 * again when a save lands.
 */
export function useWeighIns() {
  const store = useWeighInStore();
  const list = useCallback(() => store.list(), [store]);
  const { found: weighIns, readAgain } = useSavedReading(list);
  return { weighIns, readAgain };
}
