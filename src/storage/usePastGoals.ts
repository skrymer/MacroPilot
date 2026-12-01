import { useCallback } from 'react';

import { useGoalStore } from './GoalStoreContext';
import { useSavedReading } from './useSavedReading';

/**
 * The Goals a later one or a switch to maintenance ended, newest first: read each time the screen is
 * come to, again when asked, and again when a save lands.
 */
export function usePastGoals() {
  const store = useGoalStore();
  const list = useCallback(() => store.listPast(), [store]);
  const { found: past, ...reading } = useSavedReading(list);
  return { past, ...reading };
}
