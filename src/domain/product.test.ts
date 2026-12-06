import { productOffered } from './product';

/** Skyr natural as Open Food Facts gives it: every figure stated. */
const SKYR = {
  name: 'Skyr natural',
  barcode: '5711953068881',
  protein: 11,
  carbohydrate: 4,
  fat: 0.2,
  statedKcal: 63,
  source: 'Open Food Facts' as const,
};

describe('productOffered', () => {
  it('refuses a product with a blank name', () => {
    // Given Skyr's figures under a name of spaces alone
    const blank = { ...SKYR, name: '   ' };

    // When it is offered
    const offering = () => productOffered(blank);

    // Then it is refused
    expect(offering).toThrow('A product needs a name');
  });

  it.each(['protein', 'carbohydrate', 'fat'] as const)('refuses a negative %s', (macro) => {
    // Given Skyr with that figure below 0
    const negative = { ...SKYR, [macro]: -1 };

    // When it is offered
    const offering = () => productOffered(negative);

    // Then it is refused
    expect(offering).toThrow(`${macro} must be 0 or more`);
  });

  it('keeps a figure the source does not state as not stated, never 0', () => {
    // Given Skyr with no fat stated
    const { fat: _fat, ...noFat } = SKYR;

    // When it is offered
    const offered = productOffered(noFat);

    // Then its fat is still not stated, and nothing else changed
    expect(offered.fat).toBeUndefined();
    expect(offered).toEqual(noFat);
  });

  it('drops a negative fibre as not stated, and keeps the rest', () => {
    // Given Skyr with a fibre of -0.5, which no food can have
    const product = { ...SKYR, fibre: -0.5 };

    // When it is offered
    const offered = productOffered(product);

    // Then the fibre is not stated, and Skyr's other figures stand
    expect(offered).toEqual(SKYR);
  });

  it('drops an ABV over 100 as not stated, and keeps the rest', () => {
    // Given Skyr with an alcohol of 140% by volume, which no drink can have
    const product = { ...SKYR, abv: 140 };

    // When it is offered
    const offered = productOffered(product);

    // Then the ABV is not stated, and Skyr's other figures stand
    expect(offered).toEqual(SKYR);
  });

  it('offers carbohydrate without the fibre folded into it, keeping the figure as given', () => {
    // Given the wrap's record: its fibre folded into its carbohydrate (foldedFibre.test.ts)
    const wrap = {
      ...SKYR,
      protein: 19.4285714285714,
      carbohydrate: 29.4285714285714,
      fat: 9.28571428571429,
      fibre: 16.7142857142857,
      statedKcal: 246,
    };

    // When it is offered
    const offered = productOffered(wrap);

    // Then its carbohydrate is 29.4285714285714 − 16.7142857142857, the figure as given kept beside it
    expect(offered.carbohydrate).toBeCloseTo(12.7142857142857, 9);
    expect(offered.carbohydrateAsGiven).toBe(29.4285714285714);
    expect(offered.fibre).toBe(16.7142857142857);
  });
});
