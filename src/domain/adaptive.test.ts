import { reviewMaintenance } from './adaptive';

const PROFILE = { sex: 'male', born: '1984-03-14', heightCm: 181, countsCalories: true } as const;

/** The day the review is for; its Adaptive Window is the 15th to the 28th. */
const DAY = '2026-11-29';

/** A review before `DAY`, at a maintenance of 2400 kcal. */
const BEFORE = {
  day: '2026-11-22',
  basis: 'seed' as const,
  trendKg: 100,
  maintenanceKcal: 2400,
  budgetKcal: 2400,
  proteinFloorG: 200,
};

/** An entry of so many kcal on each of these days of November. */
const eaten = (kcal: number, ...days: number[]) =>
  days.map((day) => ({ day: `2026-11-${String(day).padStart(2, '0')}`, calories: kcal }));

describe('reviewMaintenance', () => {
  it('learns maintenance from the window’s logged days and the trend’s move across it', () => {
    // Given 100 kg on the 15th and 99 kg on the 29th, and 2000 kcal on ten days of the window
    const weighIns = [
      { day: '2026-11-15', kg: 100 },
      { day: '2026-11-29', kg: 99 },
    ];
    const entries = eaten(2000, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24);

    // When the review of the 29th sets its maintenance
    const maintenance = reviewMaintenance({
      profile: PROFILE,
      weighIns,
      entries,
      reviews: [BEFORE],
      day: DAY,
    });

    // Then it is 2000 kcal plus a kilo lost at 7700 kcal over 14 days: 2550 kcal, adaptive
    expect(maintenance.basis).toBe('adaptive');
    expect(maintenance.kcal).toBeCloseTo(2550, 2);
  });

  it('reads only the window’s entries, none from before it or from the review’s own day', () => {
    // Given the learnt case, and 9000 kcal on the 14th, before the window, and on the 29th itself
    const weighIns = [
      { day: '2026-11-15', kg: 100 },
      { day: '2026-11-29', kg: 99 },
    ];
    const entries = [
      ...eaten(2000, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24),
      ...eaten(9000, 14, 29),
    ];

    // When the review of the 29th sets its maintenance
    const maintenance = reviewMaintenance({
      profile: PROFILE,
      weighIns,
      entries,
      reviews: [BEFORE],
      day: DAY,
    });

    // Then it is the window's alone: 2550 kcal
    expect(maintenance.kcal).toBeCloseTo(2550, 2);
  });

  it('reads no entry logged for the day after the review’s, tomorrow when it runs', () => {
    // Given the learnt case, and 9000 kcal logged for the 30th, the day after the review's
    const weighIns = [
      { day: '2026-11-15', kg: 100 },
      { day: '2026-11-29', kg: 99 },
    ];
    const entries = [...eaten(2000, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24), ...eaten(9000, 30)];

    // When the review of the 29th sets its maintenance
    const maintenance = reviewMaintenance({
      profile: PROFILE,
      weighIns,
      entries,
      reviews: [BEFORE],
      day: DAY,
    });

    // Then the 30th is not in it: 2550 kcal, as without it
    expect(maintenance.kcal).toBeCloseTo(2550, 2);
  });

  it('reads no weigh-in dated after the review’s day', () => {
    // Given the learnt case, and 90 kg on 1 December, after the review's day
    const weighIns = [
      { day: '2026-11-15', kg: 100 },
      { day: '2026-11-29', kg: 99 },
      { day: '2026-12-01', kg: 90 },
    ];
    const entries = eaten(2000, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24);

    // When the review of the 29th sets its maintenance
    const maintenance = reviewMaintenance({
      profile: PROFILE,
      weighIns,
      entries,
      reviews: [BEFORE],
      day: DAY,
    });

    // Then the later weigh-in moves nothing: 2550 kcal
    expect(maintenance.kcal).toBeCloseTo(2550, 2);
  });

  it('takes a weigh-in on the window’s first day as its anchor, not as one inside it', () => {
    // Given a weigh-in on the 15th alone, the window's first day, and ten logged days
    const weighIns = [{ day: '2026-11-15', kg: 100 }];
    const entries = eaten(2000, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24);

    // When the review of the 29th sets its maintenance
    const maintenance = reviewMaintenance({
      profile: PROFILE,
      weighIns,
      entries,
      reviews: [BEFORE],
      day: DAY,
    });

    // Then it is held for no weigh-in inside the window
    expect(maintenance.heldReason).toBe('no weigh-in');
  });

  it('spreads the loss over the days it spans when more than 14', () => {
    // Given 100 kg on the 9th, six days before the window, and 99 kg on the 29th: 20 days apart
    const weighIns = [
      { day: '2026-11-09', kg: 100 },
      { day: '2026-11-29', kg: 99 },
    ];
    const entries = eaten(2000, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24);

    // When the review of the 29th sets its maintenance
    const maintenance = reviewMaintenance({
      profile: PROFILE,
      weighIns,
      entries,
      reviews: [BEFORE],
      day: DAY,
    });

    // Then the kilo's 7700 kcal is spread over 20 days: 2000 + 385
    expect(maintenance.kcal).toBeCloseTo(2385, 2);
  });

  it('holds the review before for a thin log: nine logged days', () => {
    // Given the same weigh-ins, and 2000 kcal on nine days of the window
    const weighIns = [
      { day: '2026-11-15', kg: 100 },
      { day: '2026-11-29', kg: 99 },
    ];
    const entries = eaten(2000, 15, 16, 17, 18, 19, 20, 21, 22, 23);

    // When the review of the 29th sets its maintenance
    const maintenance = reviewMaintenance({
      profile: PROFILE,
      weighIns,
      entries,
      reviews: [BEFORE],
      day: DAY,
    });

    // Then the 22nd's 2400 kcal is held, for a thin log
    expect(maintenance).toEqual({ kcal: 2400, basis: 'held', heldReason: 'thin log' });
  });

  it('holds the review before for a thin log when the logged days hold no calories', () => {
    // Given the same weigh-ins, and entries of 0 kcal on ten days of the window
    const weighIns = [
      { day: '2026-11-15', kg: 100 },
      { day: '2026-11-29', kg: 99 },
    ];
    const entries = eaten(0, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24);

    // When the review of the 29th sets its maintenance
    const maintenance = reviewMaintenance({
      profile: PROFILE,
      weighIns,
      entries,
      reviews: [BEFORE],
      day: DAY,
    });

    // Then the 22nd's 2400 kcal is held, for a thin log
    expect(maintenance).toEqual({ kcal: 2400, basis: 'held', heldReason: 'thin log' });
  });

  it('holds the review before when the sum comes out under the basal rate: log and scale disagree', () => {
    // Given the same weigh-ins, and 500 kcal on ten days: 500 + 550 = 1050 kcal, under his ~1940
    const weighIns = [
      { day: '2026-11-15', kg: 100 },
      { day: '2026-11-29', kg: 99 },
    ];
    const entries = eaten(500, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24);

    // When the review of the 29th sets its maintenance
    const maintenance = reviewMaintenance({
      profile: PROFILE,
      weighIns,
      entries,
      reviews: [BEFORE],
      day: DAY,
    });

    // Then the 22nd's 2400 kcal is held, the log and the scale disagreeing
    expect(maintenance).toEqual({
      kcal: 2400,
      basis: 'held',
      heldReason: 'log and scale disagree',
    });
  });

  it('holds the review before when the sum is 0 kcal or less, though over a basal rate under 0', () => {
    // Given details whose basal rate is under 0 (a woman of 86 at 1 cm and 20 kg), 1 kcal on ten
    // days, and a trend that rose a tenth of a kilo: a sum a little under 0 kcal
    const profile = {
      sex: 'female',
      born: '1940-03-14',
      heightCm: 1,
      countsCalories: true,
    } as const;
    const weighIns = [
      { day: '2026-11-15', kg: 20 },
      { day: '2026-11-29', kg: 20.1 },
    ];
    const entries = eaten(1, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24);

    // When the review of the 29th sets its maintenance
    const maintenance = reviewMaintenance({
      profile,
      weighIns,
      entries,
      reviews: [BEFORE],
      day: DAY,
    });

    // Then no body burns that: the log and the scale disagree, and the 2400 kcal before is held
    expect(maintenance).toEqual({
      kcal: 2400,
      basis: 'held',
      heldReason: 'log and scale disagree',
    });
  });

  it('holds the review before with no weigh-in on or before the window’s first day: short history', () => {
    // Given weigh-ins only from the 20th, and 2000 kcal on ten days of the window
    const weighIns = [
      { day: '2026-11-20', kg: 100 },
      { day: '2026-11-29', kg: 99 },
    ];
    const entries = eaten(2000, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24);

    // When the review of the 29th sets its maintenance
    const maintenance = reviewMaintenance({
      profile: PROFILE,
      weighIns,
      entries,
      reviews: [BEFORE],
      day: DAY,
    });

    // Then the 22nd's 2400 kcal is held, for a short history
    expect(maintenance).toEqual({ kcal: 2400, basis: 'held', heldReason: 'short history' });
  });

  it('names short history first when the log is thin as well, as every second review has it', () => {
    // Given weigh-ins only from the 20th, and 2000 kcal on three days
    const weighIns = [
      { day: '2026-11-20', kg: 100 },
      { day: '2026-11-29', kg: 99 },
    ];
    const entries = eaten(2000, 26, 27, 28);

    // When the review of the 29th sets its maintenance
    const maintenance = reviewMaintenance({
      profile: PROFILE,
      weighIns,
      entries,
      reviews: [BEFORE],
      day: DAY,
    });

    // Then it is held for a short history, the one thing logging cannot lift
    expect(maintenance.heldReason).toBe('short history');
  });

  it('holds the review before with no weigh-in inside the window: no weigh-in', () => {
    // Given a weigh-in on the 10th alone, before the window, and 2000 kcal on ten days of it
    const weighIns = [{ day: '2026-11-10', kg: 100 }];
    const entries = eaten(2000, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24);

    // When the review of the 29th sets its maintenance
    const maintenance = reviewMaintenance({
      profile: PROFILE,
      weighIns,
      entries,
      reviews: [BEFORE],
      day: DAY,
    });

    // Then the 22nd's 2400 kcal is held, for no weigh-in
    expect(maintenance).toEqual({ kcal: 2400, basis: 'held', heldReason: 'no weigh-in' });
  });

  it('seeds by formula when the window cannot teach and there is no earlier review', () => {
    // Given a man of 42 weighed at 82 kg on the 29th alone, and no review before
    const weighIns = [{ day: '2026-11-29', kg: 82 }];

    // When the first review, of the 29th, sets its maintenance
    const maintenance = reviewMaintenance({
      profile: PROFILE,
      weighIns,
      entries: [],
      reviews: [],
      day: DAY,
    });

    // Then it is the Formula seed: (820 + 1131.25 − 210 + 5) × 1.4
    expect(maintenance.basis).toBe('seed');
    expect(maintenance.kcal).toBeCloseTo(2444.75, 10);
  });
});
