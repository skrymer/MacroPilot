import type { Food } from '@/domain/food';
import type { ProductAnswer } from '@/domain/openFoodFacts';
import type { FoodStore } from '@/storage/FoodStore';

import type { ProductLookup } from './ProductLookup';

/** How a Lookup ends (CONTEXT.md, **Lookup**): already a Food, or what Open Food Facts said. */
export type LookupOutcome = { kind: 'already'; food: Food } | ProductAnswer;

/** A scanned barcode's product: the Foods first, then Open Food Facts (ADR 0015). */
export async function lookUp(
  barcode: string,
  { foods, products, signal }: { foods: FoodStore; products: ProductLookup; signal: AbortSignal },
): Promise<LookupOutcome> {
  const kept = await foods.findByBarcode(barcode);
  if (kept) return { kind: 'already', food: kept };
  return products.lookUp(barcode, signal);
}
