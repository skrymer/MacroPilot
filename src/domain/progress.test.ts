import { drift, goalProgress, pace } from './progress';

/** A Goal set on 1 November at a trend of 90 kg, for 80 kg at 0.5 kg a week. */
const GOAL = { setOn: '2026-11-01', startKg: 90, targetKg: 80, rateKgPerWeek: 0.5 };

describe('goalProgress', () => {
  it('gives the kg to go, the percent of the way and the planned finish at the Goal’s rate', () => {
    // Given a trend of 85.5 kg on 1 December, from one weigh-in on that day
    const weighIns = [{ day: '2026-12-01', kg: 85.5 }];

    // When the Goal's progress is read that day
    const progress = goalProgress(GOAL, weighIns, '2026-12-01');

    // Then 5.5 kg to go, 45% of the way, and a finish 77 days on at 0.5 kg a week
    expect(progress?.kgToGo).toBeCloseTo(5.5, 10);
    expect(progress?.percent).toBeCloseTo(45, 10);
    expect(progress?.plannedFinish).toBe('2027-02-16');
  });

  it('keeps the percent between 0 and 100 when the trend is above the start or under the target', () => {
    // Given a trend of 92 kg one day and of 79 kg the other
    const above = [{ day: '2026-12-01', kg: 92 }];
    const under = [{ day: '2026-12-01', kg: 79 }];

    // When the Goal's progress is read on each
    const [fromAbove, fromUnder] = [above, under].map((w) => goalProgress(GOAL, w, '2026-12-01'));

    // Then 0% above the start, and 100% under the target with no kg to go and the finish today
    expect(fromAbove?.percent).toBe(0);
    expect(fromUnder).toEqual({ kgToGo: 0, percent: 100, plannedFinish: '2026-12-01' });
  });
});

describe('goalProgress, observed', () => {
  it('gives the Observed Rate, its Pace and the finish at that rate', () => {
    // Given a weigh-in every day from 1 to 29 November, 0.1 kg lighter each day: a trend of 88.05 kg
    // on the 29th, 8.05 kg above the target, and an Observed Rate of 0.65 kg a week on 1 December
    const weighIns = Array.from({ length: 29 }, (_, i) => ({
      day: `2026-11-${String(i + 1).padStart(2, '0')}`,
      kg: 90 - 0.1 * i,
    }));

    // When the Goal's progress is read on 1 December
    const progress = goalProgress(GOAL, weighIns, '2026-12-01');

    // Then Ahead of 0.5 kg a week, and done 87 days on at 0.65 kg a week (8.05 ÷ 0.65 × 7 = 86.7)
    expect(progress?.observedRate).toBeCloseTo(0.65, 10);
    expect(progress?.pace).toBe('ahead');
    expect(progress?.observedFinish).toBe('2027-02-26');
  });

  it('gives a Stalled trend no observed finish, though it has a rate', () => {
    // Given 85 kg every day from 1 to 29 November: a trend that has not moved
    const weighIns = Array.from({ length: 29 }, (_, i) => ({
      day: `2026-11-${String(i + 1).padStart(2, '0')}`,
      kg: 85,
    }));

    // When the Goal's progress is read on 1 December
    const progress = goalProgress(GOAL, weighIns, '2026-12-01');

    // Then a rate of 0 kg a week, Stalled, and no finish at it
    expect(progress?.observedRate).toBe(0);
    expect(progress?.pace).toBe('stalled');
    expect(progress?.observedFinish).toBeUndefined();
  });
});

describe('goalProgress, a weight that has not moved', () => {
  it('is Stalled, with no finish and no throw, when the same weight is weighed on uneven days', () => {
    // Given 40.1 kg on six days of November, three to seven apart, and a Goal for 38 kg
    const weighIns = [1, 4, 9, 16, 22, 29].map((d) => ({
      day: `2026-11-${String(d).padStart(2, '0')}`,
      kg: 40.1,
    }));
    const goal = { setOn: '2026-11-01', startKg: 40.1, targetKg: 38, rateKgPerWeek: 0.25 };

    // When its progress is read on 1 December
    const progress = goalProgress(goal, weighIns, '2026-12-01');

    // Then the trend has not moved: a rate of 0 kg a week, Stalled, and no finish at it
    expect(progress?.observedRate).toBe(0);
    expect(progress?.pace).toBe('stalled');
    expect(progress?.observedFinish).toBeUndefined();
  });
});

describe('drift', () => {
  it('is Holding within 0.1 kg a week either way, Drifting past it, Gathering data with no rate', () => {
    // Given Observed Rates at each edge of the band and either side of it, and none

    // When each is judged
    const judged = [undefined, -0.101, -0.1, 0, 0.1, 0.101].map((rate) => drift(rate));

    // Then a gain past the band drifts up, a loss past it down, and no rate gathers data
    expect(judged).toEqual([
      'gathering data',
      'drifting up',
      'holding',
      'holding',
      'holding',
      'drifting down',
    ]);
  });
});

describe('pace', () => {
  it('is Stalled at 0 or less, Behind under 0.8 of the rate, Ahead over 1.2 of it, else On pace', () => {
    // Given a Goal's rate of 0.5 kg a week: its band runs from 0.4 to 0.6

    // When observed rates at each edge and either side of it are judged
    const judged = [-0.1, 0, 0.001, 0.399, 0.4, 0.6, 0.601].map((rate) => pace(rate, 0.5));

    // Then each edge falls on the side the reference puts it
    expect(judged).toEqual([
      'stalled',
      'stalled',
      'behind',
      'behind',
      'on pace',
      'on pace',
      'ahead',
    ]);
  });
});
