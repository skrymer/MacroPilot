import {
  caloriesOver,
  caloriesSpan,
  intakeOn,
  timelineFrom,
  weightSpan,
  weightTimeline,
} from './timeline';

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
    const planned = weightTimeline(weighIns, '2026-12-10', 28, goal)?.map((day) => day.planned);

    // Then the 8th has no Planned Weight, the 9th 84 kg, and the 10th 84 − 0.7 ÷ 7 = 83.9 kg
    expect(planned?.[0]).toBeUndefined();
    expect(planned?.[1]).toBe(84);
    expect(planned?.[2]).toBeCloseTo(83.9, 10);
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
      { day: '2026-12-09', kg: 84, trend: 84, planned: 85 },
      { day: '2026-12-10', kg: 83, trend: 83.9, planned: 82.5 },
    ];

    // When their span is taken
    const span = weightSpan(days);

    // Then it runs from the plan's 82.5 kg to its 85 kg, so the plan stays on the chart
    expect(span).toEqual({ lightestKg: 82.5, heaviestKg: 85 });
  });
});

describe('caloriesSpan', () => {
  it('runs up to the most eaten or the highest budget, a day with neither counting for nothing', () => {
    // Given 2,300 kcal against 2,000, a day not logged under a budget of 2,450, and a day with neither
    const days = [{ calories: 2300, budgetKcal: 2000 }, { budgetKcal: 2450 }, {}];

    // When their span is taken
    const span = caloriesSpan(days);

    // Then it runs up to the 2,450 kcal budget, above the 2,300 eaten
    expect(span).toEqual({ highestKcal: 2450 });
  });
});

/** A Weekly Review's figures but its day and budget. */
const REVIEW = { trendKg: 84, maintenanceKcal: 2500, proteinFloorG: 160, basis: 'seed' as const };

describe('intakeOn', () => {
  it('gives a day its Calories, the sum of its entries', () => {
    // Given 600 kcal and 450 kcal on 9 December, and 2,000 kcal on the 10th
    const entries = [
      { day: '2026-12-09', calories: 600 },
      { day: '2026-12-09', calories: 450 },
      { day: '2026-12-10', calories: 2000 },
    ];

    // When the 9th's intake is read
    const intake = intakeOn('2026-12-09', entries, []);

    // Then it is 600 + 450 = 1,050 kcal
    expect(intake.calories).toBe(1050);
  });

  it('gives a day without entries no Calories, never 0 kcal', () => {
    // Given 2,000 kcal on 10 December and nothing on the 9th
    const entries = [{ day: '2026-12-10', calories: 2000 }];

    // When the 9th's intake is read
    const intake = intakeOn('2026-12-09', entries, []);

    // Then it has none: the day was not logged
    expect(intake.calories).toBeUndefined();
  });

  it('says a day of estimates alone is estimated, and a day with a weighed entry is not', () => {
    // Given two estimates on 9 December, and an estimate beside a weighed entry on the 10th
    const entries = [
      { day: '2026-12-09', calories: 600, label: 'Curry' },
      { day: '2026-12-09', calories: 450, label: 'Toast' },
      { day: '2026-12-10', calories: 300, label: 'Soup' },
      { day: '2026-12-10', calories: 230 },
    ];

    // When each day's intake is read
    const ninth = intakeOn('2026-12-09', entries, []);
    const tenth = intakeOn('2026-12-10', entries, []);

    // Then the 9th is estimated, and the 10th, partly weighed, is not
    expect(ninth.estimated).toBe(true);
    expect(tenth.estimated).toBeUndefined();
  });

  it('gives a day the Calorie Budget of the Weekly Review that held it', () => {
    // Given reviews on 30 November at 1,900 kcal and on 7 December at 1,840 kcal
    const reviews = [
      { ...REVIEW, day: '2026-11-30', budgetKcal: 1900 },
      { ...REVIEW, day: '2026-12-07', budgetKcal: 1840 },
    ];

    // When 6 December's intake is read, and 9 December's
    const sixth = intakeOn('2026-12-06', [], reviews);
    const ninth = intakeOn('2026-12-09', [], reviews);

    // Then the 6th is held to 30 November's 1,900 kcal, and the 9th to 7 December's 1,840 kcal
    expect(sixth.budgetKcal).toBe(1900);
    expect(ninth.budgetKcal).toBe(1840);
  });

  it('judges a day at its budget within it', () => {
    // Given a review on 7 December at 2,000 kcal, and 2,000 kcal on the 9th
    const reviews = [{ ...REVIEW, day: '2026-12-07', budgetKcal: 2000 }];

    // When the 9th's intake is read
    const intake = intakeOn('2026-12-09', [{ day: '2026-12-09', calories: 2000 }], reviews);

    // Then it is within: at the budget is not past it
    expect(intake.standing).toBe('within');
  });

  it('judges a day past its budget, by up to a tenth, slightly over', () => {
    // Given a review on 7 December at 2,000 kcal, and 2,200 kcal on the 9th
    const reviews = [{ ...REVIEW, day: '2026-12-07', budgetKcal: 2000 }];

    // When the 9th's intake is read
    const intake = intakeOn('2026-12-09', [{ day: '2026-12-09', calories: 2200 }], reviews);

    // Then it is slightly over: 2,200 kcal is past 2,000 kcal, and not past 2,000 × 1.1 = 2,200 kcal
    expect(intake.standing).toBe('slightly over');
  });

  it('judges a day more than a tenth past its budget over budget', () => {
    // Given a review on 7 December at 2,000 kcal, and 2,201 kcal on the 9th
    const reviews = [{ ...REVIEW, day: '2026-12-07', budgetKcal: 2000 }];

    // When the 9th's intake is read
    const intake = intakeOn('2026-12-09', [{ day: '2026-12-09', calories: 2201 }], reviews);

    // Then it is over budget: 2,201 kcal is past 2,000 × 1.1 = 2,200 kcal
    expect(intake.standing).toBe('over budget');
  });

  it('judges no day before the first Weekly Review, which held it to no budget', () => {
    // Given a first review on 7 December, and 2,600 kcal on the 5th
    const reviews = [{ ...REVIEW, day: '2026-12-07', budgetKcal: 2000 }];

    // When the 5th's intake is read
    const intake = intakeOn('2026-12-05', [{ day: '2026-12-05', calories: 2600 }], reviews);

    // Then it has its 2,600 kcal, no budget and no standing (no verdict before Setup)
    expect(intake).toEqual({ calories: 2600 });
  });

  it('judges no day without entries, though a budget held it', () => {
    // Given a review on 7 December at 2,000 kcal, and nothing logged on the 9th
    const reviews = [{ ...REVIEW, day: '2026-12-07', budgetKcal: 2000 }];

    // When the 9th's intake is read
    const intake = intakeOn('2026-12-09', [], reviews);

    // Then it has its budget, and neither Calories nor a standing: an unlogged day is not within
    expect(intake).toEqual({ budgetKcal: 2000 });
  });
});

describe('timelineFrom', () => {
  it('opens the longest window 90 days back, today being its last', () => {
    // Given today, 12 December
    // When the longest window's first day is read
    const from = timelineFrom('2026-12-12');

    // Then it is 89 days before: 12 back to 30 November, 30 to 31 October, 31 to 30 September, and
    // 16 to 14 September
    expect(from).toBe('2026-09-14');
  });
});

describe('caloriesOver', () => {
  it('counts the window’s Logged Days, a day of two entries once, and none before the window', () => {
    // Given a window of 9 to 11 December, and entries on the 8th, twice on the 9th, and on the 11th
    const days = ['2026-12-09', '2026-12-10', '2026-12-11'];
    const entries = [
      { day: '2026-12-08', calories: 1900 },
      { day: '2026-12-09', calories: 600 },
      { day: '2026-12-09', calories: 450 },
      { day: '2026-12-11', calories: 2000 },
    ];

    // When the window's Calories are read
    const { loggedDays } = caloriesOver(days, entries, []);

    // Then 2 of its 3 days are logged: the 9th and the 11th, and not the 8th, before it
    expect(loggedDays).toBe(2);
  });

  it('gives each day of the window its Calories against the budget that held it, oldest first', () => {
    // Given a window of 9 and 10 December, a review on the 7th at 2,000 kcal, and 600 kcal and
    // 1,700 kcal on the 9th
    const reviews = [{ ...REVIEW, day: '2026-12-07', budgetKcal: 2000 }];
    const entries = [
      { day: '2026-12-09', calories: 600 },
      { day: '2026-12-09', calories: 1700 },
    ];

    // When the window's Calories are read
    const { days } = caloriesOver(['2026-12-09', '2026-12-10'], entries, reviews);

    // Then the 9th is 600 + 1,700 = 2,300 kcal of 2,000 kcal, past 2,000 × 1.1 = 2,200 kcal and so
    // over budget; the 10th, not logged, has its budget alone
    expect(days).toEqual([
      { calories: 2300, budgetKcal: 2000, standing: 'over budget' },
      { budgetKcal: 2000 },
    ]);
  });
});
