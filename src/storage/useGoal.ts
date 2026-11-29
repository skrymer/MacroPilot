import { useCallback, useEffect, useEffectEvent } from 'react';

import { useGoalStore } from './GoalStoreContext';
import { useReviewingWritten } from './ReviewingStoreContext';
import { useReading } from './useReading';

/**
 * The user's Goal, read each time the screen is come to, again when asked, and again when a save
 * lands, which can be after the screen was come back to: a list of the one set, empty before there is
 * one.
 */
export function useGoal() {
  const store = useGoalStore();
  const written = useReviewingWritten();
  const list = useCallback(
    () => store.read().then((set) => (set === undefined ? [] : [set])),
    [store],
  );
  const { found: goal, readAgain } = useReading(list);
  const readItAgain = useEffectEvent(() => void readAgain());
  useEffect(() => {
    if (written > 0) readItAgain();
  }, [written]);
  return { goal, readAgain };
}
