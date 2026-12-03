import { createContext, useContext, type ReactNode } from 'react';

import type { TagStore } from './TagStore';

const TagStoreContext = createContext<TagStore | null>(null);

/** Hands screens their `TagStore`, so a test can hand them one in memory. */
export function TagStoreProvider({ store, children }: { store: TagStore; children: ReactNode }) {
  return <TagStoreContext.Provider value={store}>{children}</TagStoreContext.Provider>;
}

export function useTagStore(): TagStore {
  const store = useContext(TagStoreContext);
  if (store === null) throw new Error('useTagStore needs a TagStoreProvider');
  return store;
}
