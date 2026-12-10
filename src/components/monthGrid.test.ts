import { monthGrid } from './monthGrid';

describe('monthGrid', () => {
  it('starts on the Monday on or before the month’s first day', () => {
    // Given December 2026, whose 1st is a Tuesday

    // When its grid is laid out
    const days = monthGrid('2026-12');

    // Then it starts on Monday 30 November
    expect(days[0]).toBe('2026-11-30');
  });
});
