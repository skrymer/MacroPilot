import { productAnswer, type ProductAnswer } from '@/domain/openFoodFacts';

import type { ProductLookup } from './ProductLookup';

/** Open Food Facts asks every caller to name itself and how to reach whoever runs it (ADR 0015). */
const USER_AGENT = 'MacroPilot/1.0 (https://github.com/skrymer/MacroPilot)';

/** The reference's own limit on the client (ADR 0015). */
const TIMEOUT_MS = 8000;

/** Open Food Facts, asked directly from the phone (ADR 0015). */
export class OpenFoodFactsLookup implements ProductLookup {
  async lookUp(barcode: string, signal: AbortSignal): Promise<ProductAnswer> {
    // An abort that came before the request fires no listener added after it.
    if (signal.aborted) return { kind: 'no answer' };
    // The request ends at the caller's abort, or when its time is up: one request, never retried.
    const ending = new AbortController();
    const end = () => ending.abort();
    signal.addEventListener('abort', end);
    const timer = setTimeout(end, TIMEOUT_MS);
    try {
      const response = await fetch(
        `https://world.openfoodfacts.org/api/v2/product/${barcode}.json?fields=product_name,nutriments`,
        { headers: { 'User-Agent': USER_AGENT }, signal: ending.signal },
      );
      // Too many requests, or a fault on its side: whether the product is known is not known.
      if (response.status === 429 || response.status >= 500) return { kind: 'no answer' };
      return productAnswer(response.status, await response.text(), barcode);
    } catch {
      // No network, or the request ended: nothing was heard of the product.
      return { kind: 'no answer' };
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', end);
    }
  }
}
