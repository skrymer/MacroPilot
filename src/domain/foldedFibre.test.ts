import { adjustedCarbohydrate, offeredFibre } from './foldedFibre';
import type { ProductOffered } from './product';

/** A product offered by Open Food Facts, with the figures a case names (the reference's FoodCandidateTest). */
const product = (figures: Partial<ProductOffered>): ProductOffered => ({
  name: 'Skyr',
  barcode: '5701234567890',
  protein: 5,
  carbohydrate: 5,
  fat: 5,
  statedKcal: 60,
  source: 'Open Food Facts',
  ...figures,
});

/** The wrap's real Open Food Facts record, its fibre folded into its carbohydrate. */
const WRAP = {
  protein: 19.4285714285714,
  carbohydrate: 29.4285714285714,
  fat: 9.28571428571429,
  fibre: 16.7142857142857,
  statedKcal: 246,
};

describe('adjustedCarbohydrate', () => {
  it('takes the fibre out of carbohydrate it was folded into', () => {
    // Given the wrap: as given its macros make about 312 kcal against a stated 246; less fibre, about 245.6
    const wrap = product(WRAP);

    // When its carbohydrate is judged
    const adjusted = adjustedCarbohydrate(wrap);

    // Then it is offered without the fibre: 29.4285714285714 - 16.7142857142857 = 12.7142857142857
    expect(adjusted).toBeCloseTo(12.7142857142857, 9);
  });

  it('leaves carbohydrate that already matches the stated kcal as given', () => {
    // Given the wrap as its label states it: 4 × 19.4 + 4 × 12.8 + 9 × 9.3 + 2 × 16.8 = 246.1 against 246
    const wrap = product({
      protein: 19.4,
      carbohydrate: 12.8,
      fat: 9.3,
      fibre: 16.8,
      statedKcal: 246,
    });

    // When its carbohydrate is judged
    const adjusted = adjustedCarbohydrate(wrap);

    // Then nothing is adjusted
    expect(adjusted).toBeUndefined();
  });

  it('never offers carbohydrate below 0, though the lower reading meets the stated kcal', () => {
    // Given more fibre than carbohydrate: 4 × 50 + 4 × (5 − 10) + 2 × 10 = 200, the stated kcal, as given 240
    const odd = product({ protein: 50, carbohydrate: 5, fat: 0, fibre: 10, statedKcal: 200 });

    // When its carbohydrate is judged
    const adjusted = adjustedCarbohydrate(odd);

    // Then nothing is adjusted: no reading of carbohydrate is negative
    expect(adjusted).toBeUndefined();
  });

  it('adjusts nothing when the reading without fibre already sits closer to the stated kcal', () => {
    // Given the bar: without fibre 4 × 10 + 4 × 36 + 9 × 2 = 202 against 200; less fibre 192, within 5% but further off
    const bar = product({ protein: 10, carbohydrate: 36, fat: 2, fibre: 5, statedKcal: 200 });

    // When its carbohydrate is judged
    const adjusted = adjustedCarbohydrate(bar);

    // Then nothing is adjusted
    expect(adjusted).toBeUndefined();
  });

  it('adjusts nothing when neither reading comes near the stated kcal', () => {
    // Given the wrap's folded record against a stated 400: about 312 as given, 245.6 less fibre
    const wrap = product({ ...WRAP, statedKcal: 400 });

    // When its carbohydrate is judged
    const adjusted = adjustedCarbohydrate(wrap);

    // Then nothing is adjusted
    expect(adjusted).toBeUndefined();
  });

  it('catches a drink’s folded fibre by counting its alcohol in the kcal', () => {
    // Given 5 g of alcohol (5 / 0.789 % by volume): 4 × (10 − 5) + 2 × 5 + 7 × 5 = 65, the stated kcal
    const drink = product({
      protein: 0,
      carbohydrate: 10,
      fat: 0,
      fibre: 5,
      abv: 5 / 0.789,
      statedKcal: 65,
    });

    // When its carbohydrate is judged
    const adjusted = adjustedCarbohydrate(drink);

    // Then it is offered without the fibre: 10 − 5 = 5
    expect(adjusted).toBeCloseTo(5, 9);
  });

  it.each([
    ['exactly at', 57.5, 47.5],
    ['just past', 57.5125, undefined],
  ])(
    'takes a lower reading %s 5% of the stated kcal as the edge says',
    (_, carbohydrate, expected) => {
      // Given 4 × (57.5 − 10) + 2 × 10 = 210, 5% over a stated 200 (as given 250); and 210.05, 5.025% over
      const atTheEdge = product({ protein: 0, carbohydrate, fat: 0, fibre: 10, statedKcal: 200 });

      // When its carbohydrate is judged
      const adjusted = adjustedCarbohydrate(atTheEdge);

      // Then 47.5 is offered at the edge, and nothing just past it
      expect(adjusted === undefined ? undefined : Number(adjusted.toFixed(9))).toBe(expected);
    },
  );

  it.each([
    ['no fibre is stated', { ...WRAP, fibre: undefined }],
    [
      // Heineken: 4 × 0.5 + 4 × 3.2 + 2 × 0.3 + 7 × 3.945 = 43.0 against a stated 42
      'a beer matches its stated kcal as given, alcohol counted',
      { protein: 0.5, carbohydrate: 3.2, fat: 0, fibre: 0.3, abv: 5, statedKcal: 42 },
    ],
    ['no carbohydrate is stated', { protein: 10, carbohydrate: undefined, fat: 0, fibre: 10 }],
    [
      // 298 = 4 × 10 + 4 × 60 + 9 × 2, fibre left out; as given 358, less fibre 238, neither within 5%
      'only a reading without fibre energy reproduces the stated kcal',
      { protein: 10, carbohydrate: 60, fat: 2, fibre: 30, statedKcal: 298 },
    ],
  ])('adjusts nothing when %s', (_, figures) => {
    // Given such a product
    const given = product(figures);

    // When its carbohydrate is judged
    const adjusted = adjustedCarbohydrate(given);

    // Then nothing is adjusted
    expect(adjusted).toBeUndefined();
  });

  it('offers carbohydrate that is all folded-in fibre as 0, though its figures differ by float noise', () => {
    // Given a konjac-like product whose carbohydrate and fibre are one figure to 15 digits, 3.1e-15 apart
    const konjac = product({
      protein: 0,
      carbohydrate: 2.85714285714286,
      fat: 0,
      fibre: 2.857142857142857,
      statedKcal: 5.7,
    });

    // When its carbohydrate is judged
    const adjusted = adjustedCarbohydrate(konjac);

    // Then it is offered as 0, not as 3.1e-15 which the form would refuse
    expect(adjusted).toBe(0);
  });

  it('offers carbohydrate that is all folded-in fibre as 0', () => {
    // Given 4 × 10 + 4 × (10 − 10) + 2 × 10 = 60, the stated kcal; as given 100
    const fibreOnly = product({ protein: 10, carbohydrate: 10, fat: 0, fibre: 10, statedKcal: 60 });

    // When its carbohydrate is judged
    const adjusted = adjustedCarbohydrate(fibreOnly);

    // Then it is offered as 0, not as not stated
    expect(adjusted).toBe(0);
  });

  it('adjusts nothing without a stated kcal to arbitrate', () => {
    // Given the wrap's folded record with no kcal stated
    const wrap = product({ ...WRAP, statedKcal: undefined });

    // When its carbohydrate is judged
    const adjusted = adjustedCarbohydrate(wrap);

    // Then nothing is adjusted
    expect(adjusted).toBeUndefined();
  });
});

describe('offeredFibre', () => {
  it('offers the fibre the stated kcal caught folded into the carbohydrate', () => {
    // Given the wrap's folded record
    const wrap = product(WRAP);

    // When its fibre is judged
    const fibre = offeredFibre(wrap);

    // Then its 16.7142857142857 g of fibre are offered
    expect(fibre).toBe(16.7142857142857);
  });

  it('offers the fibre when the carbohydrate as given, fibre counted, reproduces the stated kcal', () => {
    // Given the wrap as labelled: 4 × 19.4 + 4 × 12.8 + 9 × 9.3 + 2 × 16.8 = 246.1 against 246
    const wrap = product({
      protein: 19.4,
      carbohydrate: 12.8,
      fat: 9.3,
      fibre: 16.8,
      statedKcal: 246,
    });

    // When its fibre is judged
    const fibre = offeredFibre(wrap);

    // Then its 16.8 g of fibre are offered
    expect(fibre).toBe(16.8);
  });

  it.each([
    [
      // Without fibre 4 × 10 + 4 × 30 + 9 × 5 = 205, the stated kcal exactly; with fibre 213
      'the reading without it sits closer to the stated kcal',
      { protein: 10, carbohydrate: 30, fat: 5, fibre: 4, statedKcal: 205 },
    ],
    [
      // Without fibre 205, with fibre 213: both 4 kcal from a stated 209
      'the reading with it is only as close as the one without',
      { protein: 10, carbohydrate: 30, fat: 5, fibre: 4, statedKcal: 209 },
    ],
    [
      'only a reading without fibre energy reproduces the stated kcal',
      { protein: 10, carbohydrate: 60, fat: 2, fibre: 30, statedKcal: 298 },
    ],
    ['no kcal is stated to vouch for it', { ...WRAP, statedKcal: undefined }],
    [
      'a fat not stated leaves no kcal to read',
      { protein: 19.4, carbohydrate: 12.8, fat: undefined, fibre: 16.8, statedKcal: 246 },
    ],
    ['a protein not stated leaves no kcal to read', { ...WRAP, protein: undefined }],
  ])('offers no fibre when %s', (_, figures) => {
    // Given such a product
    const given = product(figures);

    // When its fibre is judged
    const fibre = offeredFibre(given);

    // Then no fibre is offered: it is not stated
    expect(fibre).toBeUndefined();
  });

  it('offers no fibre when no carbohydrate is stated', () => {
    // Given 10 g of fibre beside a carbohydrate the source does not state
    const given = product({ protein: 10, carbohydrate: undefined, fat: 0, fibre: 10 });

    // When its fibre is judged
    const fibre = offeredFibre(given);

    // Then no fibre is offered: no reading of the carbohydrate can vouch for it
    expect(fibre).toBeUndefined();
  });
});
