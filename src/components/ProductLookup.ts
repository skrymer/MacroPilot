import type { ProductAnswer } from '@/domain/openFoodFacts';

/** A nutrition source asked for a barcode's product (ADR 0015). Never throws: a failure is *no answer*. */
export interface ProductLookup {
  /** An abort of `signal`, as when Add food is left, ends the request with *no answer*. */
  lookUp(barcode: string, signal: AbortSignal): Promise<ProductAnswer>;
}
