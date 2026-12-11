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
      saveWeighIn: async (weighIn, today) => {
        await store.saveWeighIn(weighIn, today);
        landed();
      },
      removeWeighIn: async (day, today) => {
        await store.removeWeighIn(day, today);
        landed();
      },
      saveProfile: async (profile, today) => {
        await store.saveProfile(profile, today);
        landed();
      },
      switchToMaintenance: async (today) => {
        await store.switchToMaintenance(today);
        landed();
      },
      runReviewByHand: async (today) => {
        await store.runReviewByHand(today);
        landed();
      },
      catchUp: async (today) => {
        await store.catchUp(today);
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
  return useReviewingContext().store;
}

/** How many of its writes have landed: a reading keyed on it reads again after each. */
export function useReviewingWritten(): number {
  return useReviewingContext().written;
}

function useReviewingContext() {
  const context = useContext(ReviewingStoreContext);
  if (context === null) throw new Error('useReviewingStore needs a ReviewingStoreProvider');
  return context;
}
