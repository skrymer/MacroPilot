import { goalProgress, pace } from './progress';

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
