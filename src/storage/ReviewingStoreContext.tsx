import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

import type { ReviewingStore } from './ReviewingStore';

/** The store, and how many of its writes have landed: the reviews' and weigh-ins' readers read again on each. */
const ReviewingStoreContext = createContext<{ store: ReviewingStore; written: number } | null>(
  null,
);

/**
 * Hands screens their `ReviewingStore`, so a test can hand them one in memory. A save that lands after
 * the user has left its form still reaches the screen they went to, which read before it landed.
 */
export function ReviewingStoreProvider({
  store,
  children,
}: {
  store: ReviewingStore;
  children: ReactNode;
}) {
  const [written, setWritten] = useState(0);
  const counted = useMemo<ReviewingStore>(() => {
    const landed = () => setWritten((count) => count + 1);
    return {
      saveGoal: async (goal) => {
        await store.saveGoal(goal);
        landed();
      },
      saveWeighIn: async (weighIn) => {
        await store.saveWeighIn(weighIn);
        landed();
      },
      saveProfile: async (profile, today) => {
        await store.saveProfile(profile, today);
        landed();
      },
    };
  }, [store]);
  return (
    <ReviewingStoreContext.Provider value={{ store: counted, written }}>
      {children}
    </ReviewingStoreContext.Provider>
  );
}

export function useReviewingStore(): ReviewingStore {
  const context = useContext(ReviewingStoreContext);
  if (context === null) throw new Error('useReviewingStore needs a ReviewingStoreProvider');
  return context.store;
}

/** How many of its writes have landed, or none where there is no provider to write. */
export function useReviewingWritten(): number {
  return useContext(ReviewingStoreContext)?.written ?? 0;
}
