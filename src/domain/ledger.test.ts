import { budgetChange, budgetSpan, newestFirst } from './ledger';
import type { Review } from './review';

describe('newestFirst', () => {
  it('lists reviews newest first, each with its budget’s change from the review before it', () => {
    // Given budgets of 2459, 2479 and 2479 kcal on the 14th, 21st and 28th
    const review = (day: string, budgetKcal: number): Review => ({
      day,
      basis: 'seed',
      trendKg: 82,
      maintenanceKcal: budgetKcal,
      budgetKcal,
      proteinFloorG: 164,
    });
    const reviews = [
      review('2026-11-14', 2458.75),
      review('2026-11-21', 2478.75),
      review('2026-11-28', 2478.75),
    ];

    // When the ledger is made of them
    const rows = newestFirst(reviews);

    // Then the 28th leads with no change, the 21st has +20, and the 14th, the first, none
    expect(rows.map(({ review: { day }, changeKcal }) => [day, changeKcal])).toEqual([
      ['2026-11-28', undefined],
      ['2026-11-21', 20],
      ['2026-11-14', undefined],
    ]);
  });
});

describe('budgetSpan', () => {
  it('is the lowest and highest budget across the reviews, unrounded', () => {
    // Given budgets of 2458.75, 2528.75 and 2478.75 kcal
    const budgets = [2458.75, 2528.75, 2478.75];

    // When their span is asked for
    const span = budgetSpan(budgets);

    // Then it runs from the lowest to the highest
    expect(span).toEqual({ lowestKcal: 2458.75, highestKcal: 2528.75 });
  });
});

describe('budgetChange', () => {
  it('is the whole kcal the budget moved from the review before', () => {
    // Given budgets of 1960.4 kcal and then 2010.6 kcal
    const before = 1960.4;
    const now = 2010.6;

    // When the change is asked for
    const change = budgetChange(now, before);

    // Then it is the difference of the whole figures shown
    expect(change).toBe(51);
  });

  it('is none when the whole figures shown are the same', () => {
    // Given budgets of 1960.4 kcal and then 1959.6 kcal, both shown as 1960
    const before = 1960.4;
    const now = 1959.6;

    // When the change is asked for
    const change = budgetChange(now, before);

    // Then there is none, rather than a change of 0
    expect(change).toBeUndefined();
  });

  it('is none for the first review, which has none before it', () => {
    // Given a budget of 2000 kcal and no review before it
    const before = undefined;

    // When the change is asked for
    const change = budgetChange(2000, before);

    // Then there is none
    expect(change).toBeUndefined();
  });
});
