import { weightTimeline } from './timeline';

describe('weightTimeline', () => {
  it('has one day for each calendar day of the window, ending today', () => {
    // Given weigh-ins long before a 28-day window ending 10 December
    const weighIns = [
      { day: '2026-09-01', kg: 90 },
      { day: '2026-09-02', kg: 89 },
    ];

    // When the timeline is taken over 28 days
    const days = weightTimeline(weighIns, '2026-12-10', 28).map(({ day }) => day);

    // Then it runs from 13 November to 10 December, 28 days
    expect(days).toHaveLength(28);
    expect(days[0]).toBe('2026-11-13');
    expect(days.at(-1)).toBe('2026-12-10');
  });
});
