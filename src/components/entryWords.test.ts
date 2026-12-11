import { totalsOf } from '@/domain/dailyLog';

import { heldTotalsWords, tallyWords, totalsWords } from './entryWords';

/** The no-break space between a figure and its unit (DESIGN.md, *Figures*). */
const NBSP = String.fromCharCode(0xa0);

describe('totalsWords', () => {
  it.each([
    ['nothing', [], 'weighed', 'weighed'],
    [
      'estimates that state no protein',
      [{ label: 'lunch', calories: 1 }],
      'estimated',
      'notStated',
    ],
    ['estimates that state 0', [{ label: 'x', calories: 1, protein: 0 }], 'estimated', 'weighed'],
    [
      'an estimate that states none beside a weighed entry',
      [
        { label: 'lunch', calories: 1 },
        { calories: 1, protein: 1 },
      ],
      'weighed',
      'weighed',
    ],
  ])('says the kind of figure each total of %s is', (_, entries, calories, protein) => {
    // Given a day's totals
    const totals = totalsOf(entries);

    // When they are put in words
    const words = totalsWords(totals);

    // Then each says how it is to be set, an absence apart from a figure
    expect(words.caloriesKind).toBe(calories);
    expect(words.proteinKind).toBe(protein);
  });
});

describe('tallyWords', () => {
  it.each([
    [
      'a weighed entry beside an estimate',
      [
        { calories: 1000, protein: 1 },
        { label: 'x', calories: 425 },
      ],
      `1,425${NBSP}kcal`,
      'weighed',
    ],
    ['estimates alone', [{ label: 'x', calories: 850 }], `about 850${NBSP}kcal`, 'estimated'],
  ])(
    'gives the calories of %s apart, as a figure of the surest kind in them',
    (_, entries, calories, kind) => {
      // Given a day's totals
      const totals = totalsOf(entries);

      // When they are tallied
      const words = tallyWords(entries.length, totals);

      // Then the calories stand apart from the count, to be set as a total is
      expect(words.calories).toBe(calories);
      expect(words.caloriesKind).toBe(kind);
      expect(words.count).toBe(entries.length === 1 ? '1 entry' : `${entries.length} entries`);
    },
  );
});

describe('heldTotalsWords', () => {
  it('reads a day of the budget and floor held to it, protein not stated having no floor', () => {
    // Given a weighed 160 kcal with 25 g, and an estimate of 1300 kcal stating no protein; then one
    // estimate of 210 kcal alone
    const some = totalsOf([
      { calories: 160, protein: 25 },
      { label: 'Lunch out', calories: 1300 },
    ]);
    const none = totalsOf([{ label: 'Snack', calories: 210 }]);
    const held = { budgetKcal: 1840, proteinFloorG: 164 };

    // When each is put in words against a review of 1840 kcal and 164 g, and the first before any
    const words = [heldTotalsWords(some, held), heldTotalsWords(none, held), heldTotalsWords(some)];

    // Then the first is of both, the second's protein of nothing, and the third stands alone
    expect(words).toEqual([
      `1,460${NBSP}kcal of 1,840${NBSP}kcal · at least 25${NBSP}g protein of 164${NBSP}g`,
      `about 210${NBSP}kcal of 1,840${NBSP}kcal · protein not stated`,
      `1,460${NBSP}kcal · at least 25${NBSP}g protein`,
    ]);
  });

  it('never reads protein short of its floor as reaching it', () => {
    // Given 163.6 g of protein, short of a floor of 163.7 g
    const totals = totalsOf([{ calories: 1000, protein: 163.6 }]);

    // When it is put in words against a review of 1840 kcal and that floor
    const words = heldTotalsWords(totals, { budgetKcal: 1840, proteinFloorG: 163.7 });

    // Then what is known reads down and the floor up: 163 g of 164 g, never 164 g of 164 g
    expect(words).toBe(`1,000${NBSP}kcal of 1,840${NBSP}kcal · 163${NBSP}g protein of 164${NBSP}g`);
  });

  it('never reads protein that meets its floor as short of it', () => {
    // Given 164.6 g of protein, past a floor of 164.48 g
    const totals = totalsOf([{ calories: 1000, protein: 164.6 }]);

    // When it is put in words against a review of 1840 kcal and that floor
    const words = heldTotalsWords(totals, { budgetKcal: 1840, proteinFloorG: 164.48 });

    // Then both read to the nearest gram: 165 g of 164 g, never 164 g of 165 g
    expect(words).toBe(`1,000${NBSP}kcal of 1,840${NBSP}kcal · 165${NBSP}g protein of 164${NBSP}g`);
  });

  it('reads a floor as the ring does, its float noise left out', () => {
    // Given 100 g of protein, short of a floor of 124 g that a trend's arithmetic left as
    // 124.00000000000001
    const totals = totalsOf([{ calories: 1000, protein: 100 }]);

    // When it is put in words against a review of 1840 kcal and that floor
    const words = heldTotalsWords(totals, { budgetKcal: 1840, proteinFloorG: 124.00000000000001 });

    // Then the floor reads 124 g, as Today's ring reads it, never 125 g
    expect(words).toBe(`1,000${NBSP}kcal of 1,840${NBSP}kcal · 100${NBSP}g protein of 124${NBSP}g`);
  });

  it('reads protein as the ring does, its float noise left out', () => {
    // Given 25.2 g, 29.9 g and 5.9 g of protein, which a float sums to 60.99999999999999, and an
    // estimate stating none
    const totals = totalsOf([
      { calories: 100, protein: 25.2 },
      { calories: 100, protein: 29.9 },
      { calories: 100, protein: 5.9 },
      { label: 'Snack', calories: 300 },
    ]);

    // When it is put in words against a review of 1840 kcal and a floor of 164 g
    const words = heldTotalsWords(totals, { budgetKcal: 1840, proteinFloorG: 164 });

    // Then what is known reads at least 61 g, as Today's ring reads it, never 60 g
    expect(words).toBe(
      `600${NBSP}kcal of 1,840${NBSP}kcal · at least 61${NBSP}g protein of 164${NBSP}g`,
    );
  });

  it('never reads calories past their budget as within it', () => {
    // Given 1840.4 kcal, past a budget of 1840.3 kcal, with 25 g of protein
    const totals = totalsOf([{ calories: 1840.4, protein: 25 }]);

    // When they are put in words against that budget and a floor of 164 g
    const words = heldTotalsWords(totals, { budgetKcal: 1840.3, proteinFloorG: 164 });

    // Then the calories read up and the budget down: 1,841 kcal of 1,840 kcal, never 1,840 of 1,840
    expect(words).toBe(`1,841${NBSP}kcal of 1,840${NBSP}kcal · 25${NBSP}g protein of 164${NBSP}g`);
  });

  it('never reads calories within their budget as past it', () => {
    // Given 1839.2 kcal, within a budget of 1839.5 kcal, with 25 g of protein
    const totals = totalsOf([{ calories: 1839.2, protein: 25 }]);

    // When they are put in words against that budget and a floor of 164 g
    const words = heldTotalsWords(totals, { budgetKcal: 1839.5, proteinFloorG: 164 });

    // Then both read to the nearest kcal: 1,839 kcal of 1,840 kcal, never 1,840 of 1,839
    expect(words).toBe(`1,839${NBSP}kcal of 1,840${NBSP}kcal · 25${NBSP}g protein of 164${NBSP}g`);
  });
});
