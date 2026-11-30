import { createContext, useContext, type ReactNode } from 'react';

import type { ChangedCardStore } from './ChangedCardStore';

const ChangedCardStoreContext = createContext<ChangedCardStore | null>(null);

/** Hands screens their `ChangedCardStore`, so a test can hand them one in memory. */
export function ChangedCardStoreProvider({
  store,
  children,
}: {
  store: ChangedCardStore;
  children: ReactNode;
}) {
  return (
    <ChangedCardStoreContext.Provider value={store}>{children}</ChangedCardStoreContext.Provider>
  );
}

export function useChangedCardStore(): ChangedCardStore {
  const store = useContext(ChangedCardStoreContext);
  if (store === null) throw new Error('useChangedCardStore needs a ChangedCardStoreProvider');
  return store;
}
