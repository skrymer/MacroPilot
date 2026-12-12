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

  it('measures a tap from the first day, not from the box’s edge', () => {
    // Given three days across 108 dp with 4 dp at each end, so at x 4, 54 and 104
    const { nearest } = timelinePlot(THREE_DAYS, BOX);

    // When the chart is tapped at x 28, 24 dp from the first day and 26 dp from the second

    // Then it is the first day, index 0
    expect(nearest(28)).toBe(0);
  });

  it('keeps a tap past either end on the first or the last day', () => {
    // Given three days across 108 dp, the last at x 104
    const { nearest } = timelinePlot(THREE_DAYS, BOX);

    // When the chart is tapped at x −40, a day's width before the first, and at x 160, one after the last

    // Then they are the first and the last day
    expect([nearest(-40), nearest(160)]).toEqual([0, 2]);
  });

  it('puts each weigh-in at its day, the heaviest at the top and the lightest at the foot', () => {
    // Given 84 kg on the first of three days and 83 kg on the last, the trend between them
    const { weighIns } = timelinePlot(THREE_DAYS, BOX);

    // When the points are read

    // Then 84 kg stands at x 4, y 4 and 83 kg at x 104, y 100 − 4 = 96; the day without one has none
    expect(weighIns).toEqual([
      { x: 4, y: 4 },
      { x: 104, y: 96 },
    ]);
  });

  it('runs the trend through every day, on the same scale as the weigh-ins', () => {
    // Given a trend of 84, 84 and 83.81 kg between 84 and 83 kg weigh-ins
    const { trend } = timelinePlot(THREE_DAYS, BOX);

    // When the line is read

    // Then it stands at y 4, 4 and 4 + 0.19 × 92 = 21.48, at x 4, 54 and 104
    expect(trend.map(({ x }) => x)).toEqual([4, 54, 104]);
    expect(trend[0]?.y).toBe(4);
    expect(trend[1]?.y).toBe(4);
    expect(trend[2]?.y).toBeCloseTo(21.48, 10);
  });

  it('draws the plan through each day that has one, on the same scale as the weigh-ins', () => {
    // Given 84 kg on the first of three days and 83 kg on the last, and a plan from the second day of
    // 84 kg, then 83.5 kg
    const { planned } = timelinePlot(
      [
        { day: '2026-12-08', kg: 84, trend: 84 },
        { day: '2026-12-09', trend: 84, planned: 84 },
        { day: '2026-12-10', kg: 83, trend: 83.81, planned: 83.5 },
      ],
      BOX,
    );

    // When the plan's line is read

    // Then it stands at x 54, y 4 and at x 104, y 4 + 0.5 × 92 = 50; the first day, before it, has none
    expect(planned).toEqual([
      { x: 54, y: 4 },
      { x: 104, y: 50 },
    ]);
  });

  it('stands a weight that has not moved in the middle, never off the chart', () => {
    // Given 84 kg on two days, so the trend is 84 kg throughout
    const { weighIns } = timelinePlot(
      [
        { day: '2026-12-09', kg: 84, trend: 84 },
        { day: '2026-12-10', kg: 84, trend: 84 },
      ],
      BOX,
    );

    // When the points are read

    // Then both stand at y 100 ÷ 2 = 50
    expect(weighIns.map(({ y }) => y)).toEqual([50, 50]);
  });
});
