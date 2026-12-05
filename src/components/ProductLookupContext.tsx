import { createContext, useContext, type ReactNode } from 'react';

import type { ProductLookup } from './ProductLookup';

const ProductLookupContext = createContext<ProductLookup | null>(null);

/** Hands screens their `ProductLookup`, so a test can script what Open Food Facts says. */
export function ProductLookupProvider({
  products,
  children,
}: {
  products: ProductLookup;
  children: ReactNode;
}) {
  return <ProductLookupContext.Provider value={products}>{children}</ProductLookupContext.Provider>;
}

export function useProductLookup(): ProductLookup {
  const products = useContext(ProductLookupContext);
  if (products === null) throw new Error('useProductLookup needs a ProductLookupProvider');
  return products;
}
