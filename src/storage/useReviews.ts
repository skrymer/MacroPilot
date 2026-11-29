import { useCallback } from 'react';

import { useReviewStore } from './ReviewStoreContext';
import { useSavedReading } from './useSavedReading';

/** The reviews, oldest first, read each time the screen is come to, and again when a save lands. */
export function useReviews() {
  const store = useReviewStore();
  const list = useCallback(() => store.list(), [store]);
  const { found: reviews, readAgain } = useSavedReading(list);
  return { reviews, readAgain };
}
