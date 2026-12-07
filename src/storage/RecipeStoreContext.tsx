import { createContext, useContext, type ReactNode } from 'react';

import type { RecipeStore } from './RecipeStore';

const RecipeStoreContext = createContext<RecipeStore | null>(null);

/** Hands screens their `RecipeStore`, so a test can hand them one in memory. */
export function RecipeStoreProvider({
  store,
  children,
}: {
  store: RecipeStore;
  children: ReactNode;
}) {
  return <RecipeStoreContext.Provider value={store}>{children}</RecipeStoreContext.Provider>;
}

export function useRecipeStore(): RecipeStore {
  const store = useContext(RecipeStoreContext);
  if (store === null) throw new Error('useRecipeStore needs a RecipeStoreProvider');
  return store;
}
