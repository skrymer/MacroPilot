import { timelinePlot } from './timelinePlot';

const BOX = { width: 108, height: 100, inset: 4 };

const THREE_DAYS = [
  { day: '2026-12-08', kg: 84, trend: 84 },
  { day: '2026-12-09', trend: 84 },
  { day: '2026-12-10', kg: 83, trend: 83.81 },
];

describe('timelinePlot', () => {
  it('turns a tap into the nearest day', () => {
    // Given three days across 108 dp with 4 dp at each end, so at x 4, 54 and 104
    const { nearest } = timelinePlot(THREE_DAYS, BOX);

    // When the chart is tapped at x 70, 16 dp from the second day and 34 dp from the third

    // Then it is the second day, index 1
    expect(nearest(70)).toBe(1);
  });

  it('keeps a tap past either end on the first or the last day', () => {
    // Given three days across 108 dp, the last at x 104
    const { nearest } = timelinePlot(THREE_DAYS, BOX);

    // When the chart is tapped at x −40, a day's width before the first, and at x 160, one after the last

    // Then they are the first and the last day
    expect([nearest(-40), nearest(160)]).toEqual([0, 2]);
  });
});
