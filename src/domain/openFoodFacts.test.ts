import { readFileSync } from 'node:fs';
import path from 'node:path';

import { filledAfter, productAnswer } from './openFoodFacts';
import type { ProductOffered } from './product';

/** A recorded body, as text, as the network gives it. */
const recorded = (file: string) =>
  readFileSync(path.join(__dirname, 'openFoodFacts.recorded', `${file}.json`), 'utf8');

describe('productAnswer', () => {
  it('finds a full product, every figure as Open Food Facts states it but a fibre its kcal does not vouch for', () => {
    // Given Nutella's body as Open Food Facts answered it, with a 200
    const body = recorded('nutella-3017620422003');

    // When it is translated
    const answer = productAnswer(200, body, '3017620422003');

    // Then it is found: 6.3 g protein, 57.5 g carbohydrate, 30.9 g fat, 539 kcal stated; its 0 g of fibre
    // is not offered, since 533.3 kcal with it or without it is no closer to 539 (#326, Fibre dropped)
    expect(answer).toEqual({
      kind: 'found',
      product: {
        name: 'Nutella',
        barcode: '3017620422003',
        protein: 6.3,
        carbohydrate: 57.5,
        fat: 30.9,
        statedKcal: 539,
        source: 'Open Food Facts',
      },
    });
  });

  it('offers a folded label’s carbohydrate without its fibre, the figure as given kept', () => {
    // Given the wrap's body as Open Food Facts answered it: its carbohydrate counts its fibre
    const body = recorded('folded-wrap-9334169000566');

    // When it is translated
    const answer = productAnswer(200, body, '9334169000566');

    // Then its carbohydrate is 29.4285714285714 − 16.7142857142857 = 12.7142857142857, the 29.43 kept
    const product = answer.kind === 'found' ? answer.product : undefined;
    expect(product?.carbohydrate).toBeCloseTo(12.7142857142857, 9);
    expect(product?.carbohydrateAsGiven).toBe(29.4285714285714);
    expect(product?.fibre).toBe(16.7142857142857);
  });

  it('leaves a label right as given as given, its fibre kept', () => {
    // Given the cookies' body: 4 × 5.5 + 4 × 58 + 9 × 26 + 2 × 3.5 = 495, their stated kcal
    const body = recorded('cookies-3560070048786');

    // When it is translated
    const answer = productAnswer(200, body, '3560070048786');

    // Then their 58 g of carbohydrate and 3.5 g of fibre stand, with no figure as given beside them
    const product = answer.kind === 'found' ? answer.product : undefined;
    expect(product?.carbohydrate).toBe(58);
    expect(product?.carbohydrateAsGiven).toBeUndefined();
    expect(product?.fibre).toBe(3.5);
  });

  it('keeps a figure Open Food Facts does not state as not stated, never 0', () => {
    // Given the fruit clusters' body, which states no fibre
    const body = recorded('no-fibre-1234567890128');

    // When it is translated
    const answer = productAnswer(200, body, '1234567890128');

    // Then they are found with 5 g protein, 61.5 g carbohydrate, 23 g fat, and fibre not stated
    expect(answer).toEqual({
      kind: 'found',
      product: {
        name: 'Mango & Banana Oven Baked Fruit Clusters',
        barcode: '1234567890128',
        protein: 5,
        carbohydrate: 61.5,
        fat: 23,
        statedKcal: 473.231357478,
        source: 'Open Food Facts',
      },
    });
  });

  it('finds a drink, its alcohol as percent by volume and its 100 ml as 100 g', () => {
    // Given Heineken's body: per 100 ml, alcohol 5 in % vol
    const body = recorded('beer-8712000900045');

    // When it is translated
    const answer = productAnswer(200, body, '8712000900045');

    // Then it is found with 0 g protein, 3.2 g carbohydrate, 0 g fat, 5% ABV, 42 kcal stated
    expect(answer).toEqual({
      kind: 'found',
      product: {
        name: 'Heineken Beer',
        barcode: '8712000900045',
        protein: 0,
        carbohydrate: 3.2,
        fat: 0,
        abv: 5,
        statedKcal: 42,
        source: 'Open Food Facts',
      },
    });
  });

  it('says a product is not known on a 404', () => {
    // Given the body Open Food Facts sent with its 404 for a barcode it does not know
    const body = recorded('not-found-5799999999994');

    // When it is translated
    const answer = productAnswer(404, body, '5799999999994');

    // Then the product is not known
    expect(answer).toEqual({ kind: 'not known' });
  });

  it('says a product is not known when the body says status 0', () => {
    // Given the body Open Food Facts sent with a 200 for a code it calls invalid
    const body = recorded('status-0-0000000000017');

    // When it is translated
    const answer = productAnswer(200, body, '0000000000017');

    // Then the product is not known
    expect(answer).toEqual({ kind: 'not known' });
  });

  it('says a product with no name is not known', () => {
    // Given a body with status 1 whose product is empty, as Open Food Facts sent for 9780000000002
    const body = recorded('no-name-9780000000002');

    // When it is translated
    const answer = productAnswer(200, body, '9780000000002');

    // Then the product is not known: nothing usable came
    expect(answer).toEqual({ kind: 'not known' });
  });

  it('reads a nutriment Open Food Facts gives as text as its number', () => {
    // Given Nutella's body with its protein given as the text "6.3" (derived; the reference's reader takes it)
    const nutella = JSON.parse(recorded('nutella-3017620422003')) as {
      product: { nutriments: Record<string, unknown> };
    };
    nutella.product.nutriments.proteins_100g = '6.3';

    // When it is translated
    const answer = productAnswer(200, JSON.stringify(nutella), '3017620422003');

    // Then the protein is 6.3 g
    expect(answer.kind === 'found' ? answer.product.protein : undefined).toBe(6.3);
  });

  it.each([
    ['blank text', ' '],
    ['text that is no figure', 'n/a'],
  ])('takes a protein given as %s as not stated', (_, protein) => {
    // Given Nutella's body with its protein given so (derived)
    const nutella = JSON.parse(recorded('nutella-3017620422003')) as {
      product: { nutriments: Record<string, unknown> };
    };
    nutella.product.nutriments.proteins_100g = protein;

    // When it is translated
    const answer = productAnswer(200, JSON.stringify(nutella), '3017620422003');

    // Then Nutella is found, its protein not stated
    expect(answer.kind).toBe('found');
    expect(answer.kind === 'found' ? answer.product.protein : 'none').toBeUndefined();
  });

  it('says a product is not known when a body with status 1 holds no product at all', () => {
    // Given a body that says status 1 and carries no product
    const body = '{"code":"9780000000002","status":1}';

    // When it is translated
    const answer = productAnswer(200, body, '9780000000002');

    // Then the product is not known
    expect(answer).toEqual({ kind: 'not known' });
  });

  it('says a product with a negative nutriment is not known', () => {
    // Given Nutella's body with its protein made -1 (derived: Open Food Facts holds no such product)
    const nutella = JSON.parse(recorded('nutella-3017620422003')) as {
      product: { nutriments: Record<string, number> };
    };
    nutella.product.nutriments.proteins_100g = -1;

    // When it is translated
    const answer = productAnswer(200, JSON.stringify(nutella), '3017620422003');

    // Then the product is not known: nothing usable came
    expect(answer).toEqual({ kind: 'not known' });
  });

  it('finds a product whose fibre the domain refuses, with fibre not stated', () => {
    // Given Nutella's body with its fibre made -1 (derived: Open Food Facts holds no such product)
    const nutella = JSON.parse(recorded('nutella-3017620422003')) as {
      product: { nutriments: Record<string, number> };
    };
    nutella.product.nutriments.fiber_100g = -1;

    // When it is translated
    const answer = productAnswer(200, JSON.stringify(nutella), '3017620422003');

    // Then Nutella is found with its other figures, and fibre not stated
    expect(answer).toEqual({
      kind: 'found',
      product: {
        name: 'Nutella',
        barcode: '3017620422003',
        protein: 6.3,
        carbohydrate: 57.5,
        fat: 30.9,
        statedKcal: 539,
        source: 'Open Food Facts',
      },
    });
  });

  it.each([
    ['empty', ''],
    ['unreadable', '<html>Bad gateway</html>'],
  ])('gives no answer for an %s body', (_, body) => {
    // Given a 200 whose body is not Open Food Facts' JSON

    // When it is translated
    const answer = productAnswer(200, body, '3017620422003');

    // Then there is no answer: whether the product is known is not known
    expect(answer).toEqual({ kind: 'no answer' });
  });
});

/** Two products as Open Food Facts offers them: the form stands filled from one, and the other is scanned. */
const SKYR: ProductOffered = {
  name: 'Skyr',
  barcode: '5711953068881',
  protein: 11,
  carbohydrate: 4,
  fat: 0,
  statedKcal: 62,
  source: 'Open Food Facts',
};
const NUTELLA: ProductOffered = {
  name: 'Nutella',
  barcode: '3017620422003',
  protein: 6.3,
  carbohydrate: 57.5,
  fat: 30.9,
  statedKcal: 539,
  source: 'Open Food Facts',
};

describe('filledAfter', () => {
  it('stands filled from the product a lookup found, in place of the one before', () => {
    // Given a form filled from Skyr, and Nutella's barcode that Open Food Facts knows
    const last = SKYR;

    // When Nutella's barcode is read and found
    const filled = filledAfter(last, NUTELLA.barcode, { kind: 'found', product: NUTELLA });

    // Then the form stands filled from Nutella
    expect(filled).toBe(NUTELLA);
  });

  it('keeps the product the form is filled from when its own barcode is read and the lookup gets no answer', () => {
    // Given a form filled from Nutella

    // When Nutella's barcode is read again and Open Food Facts gives no answer
    const filled = filledAfter(NUTELLA, NUTELLA.barcode, { kind: 'no answer' });

    // Then nothing contradicts Nutella, and the form stays filled from it
    expect(filled).toBe(NUTELLA);
  });

  it('leaves no fill when its own barcode is read and Open Food Facts answers that it does not know it', () => {
    // Given a form filled from Nutella

    // When Nutella's barcode is read again and Open Food Facts answers not known
    const filled = filledAfter(NUTELLA, NUTELLA.barcode, { kind: 'not known' });

    // Then an answer is not an outage: no product stands behind the form
    expect(filled).toBeUndefined();
  });

  it('leaves no fill when another barcode is read and the lookup gets no answer', () => {
    // Given a form filled from Skyr

    // When Nutella's barcode is read and Open Food Facts gives no answer
    const filled = filledAfter(SKYR, NUTELLA.barcode, { kind: 'no answer' });

    // Then nothing says Skyr's figures belong to this barcode: no product stands behind the form
    expect(filled).toBeUndefined();
  });

  it('leaves no fill when the form was not filled and the lookup gets no answer', () => {
    // Given a form never filled from a product

    // When a barcode is read and Open Food Facts gives no answer
    const filled = filledAfter(undefined, NUTELLA.barcode, { kind: 'no answer' });

    // Then there is no fill to keep, and no product stands behind the form
    expect(filled).toBeUndefined();
  });
});
