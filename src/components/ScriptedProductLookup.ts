import type { ProductAnswer } from '@/domain/openFoodFacts';

import type { ProductLookup } from './ProductLookup';

/**
 * For tests: a `ProductLookup` that gives the answer the test scripts, or holds it pending until the
 * test settles it. An abort of its signal ends it with *no answer*, as the real request does.
 */
export class ScriptedProductLookup implements ProductLookup {
  /** The answer given; `'pending'` holds it until `settle`. */
  answer: ProductAnswer | 'pending' = { kind: 'not known' };
  /** Whether the signal of the last lookup was aborted, as the real request would feel it. */
  aborted = false;
  private settled?: (answer: ProductAnswer) => void;

  lookUp(_barcode: string, signal: AbortSignal): Promise<ProductAnswer> {
    this.aborted = false;
    return new Promise((resolve) => {
      this.settled = resolve;
      signal.addEventListener('abort', () => {
        this.aborted = true;
        resolve({ kind: 'no answer' });
      });
      if (this.answer !== 'pending') resolve(this.answer);
    });
  }

  /** Gives a pending lookup its answer. */
  settle(answer: ProductAnswer) {
    this.settled?.(answer);
  }
}
