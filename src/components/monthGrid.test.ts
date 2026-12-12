import { monthGrid, monthGridSpan, yearOf } from './monthGrid';

describe('yearOf', () => {
  it('takes the year of a month or a day', () => {
    // Given a month and a day of the next year
    const kept = ['2026-11', '2027-01-01'];

    // When the year of each is taken
    const years = kept.map(yearOf);

    // Then they are 2026 and 2027, as numbers to page by
    expect(years).toEqual([2026, 2027]);
  });
});

describe('monthGrid', () => {
  it('starts on the Monday on or before the month’s first day', () => {
    // Given December 2026, whose 1st is a Tuesday

    // When its grid is laid out
    const days = monthGrid('2026-12');

    // Then it starts on Monday 30 November
    expect(days[0]).toBe('2026-11-30');
  });

  it('holds six weeks, the last ending on a Sunday', () => {
    // Given December 2026, whose grid starts on Monday 30 November

    // When its grid is laid out
    const days = monthGrid('2026-12');

    // Then it holds 42 days, to Sunday 10 January 2027
    expect(days).toHaveLength(42);
    expect(days[41]).toBe('2027-01-10');
  });

  it('starts six days back when the month’s first day is a Sunday', () => {
    // Given November 2026, whose 1st is a Sunday

    // When its grid is laid out
    const days = monthGrid('2026-11');

    // Then it starts on Monday 26 October
    expect(days[0]).toBe('2026-10-26');
  });
});

describe('monthGridSpan', () => {
  it('spans the grid, its first day to its last', () => {
    // Given November 2026, whose grid starts on Monday 26 October

    // When its span is taken
    const span = monthGridSpan('2026-11');

    // Then it runs from 26 October to Sunday 6 December, the 42nd day
    expect(span).toEqual({ from: '2026-10-26', to: '2026-12-06' });
  });
});
