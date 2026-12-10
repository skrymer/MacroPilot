import { intakeBreakdown } from './intakeBreakdown';

describe('intakeBreakdown', () => {
  it('sums a Food’s Weighed Entries into one share, biggest first', () => {
    // Given Oats logged twice, 150 and 120 kcal, and Skyr once at 200 kcal
    const entries = [
      { day: '2026-12-10', foodId: 1, grams: 40, calories: 150, protein: 5, name: 'Oats' },
      { day: '2026-12-10', foodId: 2, grams: 200, calories: 200, protein: 22, name: 'Skyr' },
      { day: '2026-12-11', foodId: 1, grams: 32, calories: 120, protein: 4, name: 'Oats' },
    ];

    // When the breakdown is given
    const { shares } = intakeBreakdown(entries);

    // Then Oats is one share of 270 kcal, ahead of Skyr's 200
    expect(shares.map(({ name, calories }) => [name, calories])).toEqual([
      ['Oats', 270],
      ['Skyr', 200],
    ]);
  });
});
