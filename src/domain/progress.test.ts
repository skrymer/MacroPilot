import { goalProgress } from './progress';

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
