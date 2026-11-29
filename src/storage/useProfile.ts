import { useCallback, useEffect, useEffectEvent } from 'react';

import { useProfileStore } from './ProfileStoreContext';
import { useReviewingWritten } from './ReviewingStoreContext';
import { useReading } from './useReading';

/**
 * The user's profile, read each time the screen is come to, again when asked, and again when a save
 * lands, which can be after the screen was come back to: a list of the one saved, empty before there
 * is one.
 */
export function useProfile() {
  const store = useProfileStore();
  const written = useReviewingWritten();
  const list = useCallback(
    () => store.read().then((saved) => (saved === undefined ? [] : [saved])),
    [store],
  );
  const { found: profile, readAgain } = useReading(list);
  const readItAgain = useEffectEvent(() => void readAgain());
  useEffect(() => {
    if (written > 0) readItAgain();
  }, [written]);
  return { profile, readAgain };
}
