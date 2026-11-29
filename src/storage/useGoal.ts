import { useCallback } from 'react';

import { useGoalStore } from './GoalStoreContext';
import { useSavedReading } from './useSavedReading';

/**
 * The user's Goal, read each time the screen is come to, again when asked, and again when a save
 * lands: a list of the one set, empty before there is one.
 */
export function useGoal() {
  const store = useGoalStore();
  const list = useCallback(
    () => store.read().then((set) => (set === undefined ? [] : [set])),
    [store],
  );
  const { found: goal, ...reading } = useSavedReading(list);
  return { goal, ...reading };
}
