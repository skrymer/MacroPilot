import { useCallback } from 'react';

import { useProfileStore } from './ProfileStoreContext';
import { useSavedReading } from './useSavedReading';

/**
 * The user's profile, read each time the screen is come to, again when asked, and again when a save
 * lands: a list of the one saved, empty before there is one.
 */
export function useProfile() {
  const store = useProfileStore();
  const list = useCallback(
    () => store.read().then((saved) => (saved === undefined ? [] : [saved])),
    [store],
  );
  const { found: profile, ...reading } = useSavedReading(list);
  return { profile, ...reading };
}
