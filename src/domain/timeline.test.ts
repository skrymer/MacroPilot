import { weightSpan, weightTimeline } from './timeline';

describe('weightTimeline', () => {
  it('has one day for each calendar day of the window, ending today', () => {
    // Given weigh-ins long before a 28-day window ending 10 December
    const weighIns = [
      { day: '2026-09-01', kg: 90 },
      { day: '2026-09-02', kg: 89 },
    ];

    // When the timeline is taken over 28 days
    const days = weightTimeline(weighIns, '2026-12-10', 28)?.map(({ day }) => day);

    // Then it runs from 13 November to 10 December, 28 days
    expect(days).toHaveLength(28);
    expect(days?.[0]).toBe('2026-11-13');
    expect(days?.at(-1)).toBe('2026-12-10');
  });

  it('gives a day its weigh-in, and a day without one none, never 0 kg', () => {
    // Given 84 kg on 8 December and 83 kg on 10 December
    const weighIns = [
      { day: '2026-12-08', kg: 84 },
      { day: '2026-12-10', kg: 83 },
    ];

    // When the timeline is taken over 28 days ending 10 December
    const days = weightTimeline(weighIns, '2026-12-10', 28);

    // Then 8 and 10 December carry their weights, and 9 December none
    expect(days?.slice(-3).map(({ kg }) => kg)).toEqual([84, undefined, 83]);
  });

  it('gives each day the trend over the weigh-ins on or before it, carried across a day without one', () => {
    // Given 84 kg on 8 December and 83 kg on 10 December
    const weighIns = [
      { day: '2026-12-08', kg: 84 },
      { day: '2026-12-10', kg: 83 },
    ];

    // When the timeline is taken over 28 days ending 10 December
    const days = weightTimeline(weighIns, '2026-12-10', 28);

    // Then the trend is 84 on the 8th, still 84 on the 9th, and 84 − (1 − 0.9²) × 1 = 83.81 on the 10th
    const trends = days?.slice(-3).map(({ trend }) => trend);
    expect(trends?.[0]).toBe(84);
    expect(trends?.[1]).toBe(84);
    expect(trends?.[2]).toBeCloseTo(83.81, 10);
  });

  it('starts at the first weigh-in when the window opens before it', () => {
    // Given a first weigh-in on 8 December
    const weighIns = [
      { day: '2026-12-08', kg: 84 },
      { day: '2026-12-10', kg: 83 },
    ];

    // When the timeline is taken over 28 days ending 10 December
    const days = weightTimeline(weighIns, '2026-12-10', 28)?.map(({ day }) => day);

    // Then it runs 8, 9 and 10 December
    expect(days).toEqual(['2026-12-08', '2026-12-09', '2026-12-10']);
  });

  it('gives each day the running Goal’s Planned Weight, and a day before it was set none', () => {
    // Given weigh-ins on 8 and 10 December, and a Goal set on 9 December at 84 kg, 0.7 kg a week
    const weighIns = [
      { day: '2026-12-08', kg: 84 },
      { day: '2026-12-10', kg: 83 },
    ];
    const goal = { setOn: '2026-12-09', startKg: 84, targetKg: 80, rateKgPerWeek: 0.7 };

    // When the timeline is taken over 28 days ending 10 December, with the Goal
    const plans = weightTimeline(weighIns, '2026-12-10', 28, goal)?.map(({ plan }) => plan);

    // Then the 8th has no plan, the 9th 84 kg, and the 10th 84 − 0.7 ÷ 7 = 83.9 kg
    expect(plans?.[0]).toBeUndefined();
    expect(plans?.[1]).toBe(84);
    expect(plans?.[2]).toBeCloseTo(83.9, 10);
  });

  it('is not drawn before the second weigh-in, since a line needs two points', () => {
    // Given one weigh-in, on 8 December
    const weighIns = [{ day: '2026-12-08', kg: 84 }];

    // When the timeline is taken over 28 days ending 10 December
    const days = weightTimeline(weighIns, '2026-12-10', 28);

    // Then there is none
    expect(days).toBeUndefined();
  });
});

describe('weightSpan', () => {
  it('runs from the lightest to the heaviest of the weigh-ins and the trend', () => {
    // Given days of 84 kg, a day without a weigh-in, and 82.6 kg under a trend of 83.7 kg
    const days = [
      { day: '2026-12-08', kg: 84, trend: 84 },
      { day: '2026-12-09', trend: 84 },
      { day: '2026-12-10', kg: 82.6, trend: 83.7 },
    ];

    // When their span is taken
    const span = weightSpan(days);

    // Then it runs from 82.6 kg to 84 kg, the day without a weigh-in counting for nothing
    expect(span).toEqual({ lightestKg: 82.6, heaviestKg: 84 });
  });

  it('stretches to hold the plan where it stands above or below the weights', () => {
    // Given days of 84 kg and 83 kg, under a plan of 85 kg and then 82.5 kg
    const days = [
      { day: '2026-12-09', kg: 84, trend: 84, plan: 85 },
      { day: '2026-12-10', kg: 83, trend: 83.9, plan: 82.5 },
    ];

    // When their span is taken
    const span = weightSpan(days);

    // Then it runs from the plan's 82.5 kg to its 85 kg, so the plan stays on the chart
    expect(span).toEqual({ lightestKg: 82.5, heaviestKg: 85 });
  });
});
