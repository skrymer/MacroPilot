import { productOffered, type ProductOffered } from './product';

/** What a nutrition source said of a barcode (CONTEXT.md, **Lookup**, its last three ends). */
export type ProductAnswer =
  { kind: 'found'; product: ProductOffered } | { kind: 'not known' } | { kind: 'no answer' };

/** The two ends of a lookup that come back empty-handed: answered and knows nothing, or no answer. */
export type EmptyHanded = Exclude<ProductAnswer['kind'], 'found'>;

/**
 * The product a form stands filled from once a lookup of `read` ends: the one found, in place of the
 * one before. An outage on the barcode the form is already filled from leaves that fill, since nothing
 * contradicts it; any other end (an answer of not known, or another barcode) leaves none.
 */
export function filledAfter(
  last: ProductOffered | undefined,
  read: string,
  answer: ProductAnswer,
): ProductOffered | undefined {
  if (answer.kind === 'found') return answer.product;
  return answer.kind === 'no answer' && last?.barcode === read ? last : undefined;
}

type Body = {
  status?: number;
  product?: { product_name?: string; nutriments?: Record<string, unknown> };
};

/** A nutriment as Open Food Facts states it per 100 g (or 100 ml); undefined where it states none. */
const figure = (nutriments: Record<string, unknown>, key: string) => {
  const value = nutriments[key];
  if (typeof value === 'number') return value;
  // Open Food Facts sometimes gives a figure as text, which the reference's reader takes as the number.
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return undefined;
};

/** Open Food Facts' answer to a product request, from its HTTP status and body. */
export function productAnswer(status: number, body: string, barcode: string): ProductAnswer {
  if (status === 404) return { kind: 'not known' };
  let read: Body;
  try {
    read = JSON.parse(body) as Body;
  } catch {
    // A body that is not Open Food Facts' JSON says nothing of the product.
    return { kind: 'no answer' };
  }
  if (read.status !== 1) return { kind: 'not known' };
  const { product } = read;
  const nutriments = product?.nutriments ?? {};
  let offered: ProductOffered;
  try {
    offered = productOffered({
      name: product?.product_name ?? '',
      barcode,
      protein: figure(nutriments, 'proteins_100g'),
      carbohydrate: figure(nutriments, 'carbohydrates_100g'),
      fat: figure(nutriments, 'fat_100g'),
      fibre: figure(nutriments, 'fiber_100g'),
      abv: figure(nutriments, 'alcohol_100g'),
      statedKcal: figure(nutriments, 'energy-kcal_100g'),
      source: 'Open Food Facts',
    });
  } catch {
    // A product the domain refuses is nothing usable: an answer, and not a known product.
    return { kind: 'not known' };
  }
  return { kind: 'found', product: offered };
}
