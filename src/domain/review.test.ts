import { maintenanceOn, newReview, reviewDue, reviewFor, targetsChanged } from './review';

describe('reviewDue', () => {
  it('runs nothing before Setup, and the first review once both are there', () => {
    // Given a profile, a weigh-in, and no review yet
    const profile = PROFILE;
    const weighIns = [{ day: '2026-11-28', kg: 82 }];

    // When it is asked whether a review is due, with each missing, and with both
    const due = [
      reviewDue({ profile: undefined, weighIns, reviews: [], today: '2026-11-28' }),
      reviewDue({ profile, weighIns: [], reviews: [], today: '2026-11-28' }),
      reviewDue({ profile, weighIns, reviews: [], today: '2026-11-28' })?.day,
    ];

    // Then only the last runs one, dated today
    expect(due).toEqual([undefined, undefined, '2026-11-28']);
  });

  it('runs today’s again when today’s weigh-in is replaced, and nothing else once one exists', () => {
    // Given yesterday's review, and today's weigh-in fixed from 820 kg to 82 kg
    const reviews = [{ ...REVIEW, day: '2026-11-27' }];
    const weighIns = [{ day: '2026-11-28', kg: 82 }];

    // When it is asked whether a review is due, after the replace and after anything else
    const replaced = reviewDue({
      profile: PROFILE,
      weighIns,
      reviews,
      today: '2026-11-28',
      weighedIn: 'replaced',
    });
    const otherwise = reviewDue({ profile: PROFILE, weighIns, reviews, today: '2026-11-28' });

    // Then the replace runs today's, set from the weight as fixed
    expect(replaced?.day).toBe('2026-11-28');
    expect(replaced?.trendKg).toBe(82);
    expect(otherwise).toBeUndefined();
  });

  it('runs today’s again on a first weigh-in when the review today is held to waits for one', () => {
    // Given yesterday's review, held for no weigh-in, and today's first weigh-in of 82 kg
    const reviews = [
      { ...REVIEW, day: '2026-11-27', basis: 'held' as const, heldReason: 'no weigh-in' as const },
    ];
    const weighIns = [
      { day: '2026-11-01', kg: 84 },
      { day: '2026-11-28', kg: 82 },
    ];

    // When it is asked whether a review is due, today's weigh-in just saved
    const due = reviewDue({
      profile: PROFILE,
      weighIns,
      reviews,
      today: '2026-11-28',
      weighedIn: 'first',
    });

    // Then today's runs
    expect(due?.day).toBe('2026-11-28');
  });

  it('runs today’s again on a new weigh-in for today when a review is held today', () => {
    // Given today's review, set from 82 kg, and today's weigh-in of 75 kg saved after today's own
    // was deleted
    const reviews = [{ ...REVIEW, day: '2026-11-28' }];
    const weighIns = [{ day: '2026-11-28', kg: 75 }];

    // When it is asked whether a review is due, today's weigh-in just saved
    const due = reviewDue({
      profile: PROFILE,
      weighIns,
      reviews,
      today: '2026-11-28',
      weighedIn: 'today',
    });

    // Then today's runs again, set from 75 kg
    expect(due?.trendKg).toBe(75);
  });

  it('runs none on a new weigh-in for today when the review stands from a day before', () => {
    // Given yesterday's review, set from the seed, and today's first weigh-in of 82 kg
    const reviews = [{ ...REVIEW, day: '2026-11-27' }];
    const weighIns = [
      { day: '2026-11-01', kg: 84 },
      { day: '2026-11-28', kg: 82 },
    ];

    // When it is asked whether a review is due, today's weigh-in just saved
    const due = reviewDue({
      profile: PROFILE,
      weighIns,
      reviews,
      today: '2026-11-28',
      weighedIn: 'today',
    });

    // Then none runs: the week's review stands
    expect(due).toBeUndefined();
  });

  it('runs today’s again on a removal when a review is held today', () => {
    // Given today's review, and a typo of 50 kg on the 27th removed from 82 kg on the 1st and the
    // 28th
    const reviews = [{ ...REVIEW, day: '2026-11-28' }];
    const removedFrom = [
      { day: '2026-11-01', kg: 82 },
      { day: '2026-11-27', kg: 50 },
      { day: '2026-11-28', kg: 82 },
    ];
    const weighIns = [
      { day: '2026-11-01', kg: 82 },
      { day: '2026-11-28', kg: 82 },
    ];

    // When it is asked whether a review is due, the typo just removed
    const due = reviewDue({
      profile: PROFILE,
      weighIns,
      reviews,
      today: '2026-11-28',
      removedFrom,
    });

    // Then today's runs again, set from the trend without the typo, 82 kg
    expect(due?.trendKg).toBe(82);
  });

  it('runs none on a removal that leaves today’s trend where it was', () => {
    // Given today's review, and 82 kg on the 20th removed from 82 kg on the 1st, the 20th and the
    // 28th: the trend is 82 kg with it and without it
    const reviews = [{ ...REVIEW, day: '2026-11-28' }];
    const removedFrom = [
      { day: '2026-11-01', kg: 82 },
      { day: '2026-11-20', kg: 82 },
      { day: '2026-11-28', kg: 82 },
    ];
    const weighIns = [
      { day: '2026-11-01', kg: 82 },
      { day: '2026-11-28', kg: 82 },
    ];

    // When it is asked whether a review is due, the 20th's just removed
    const due = reviewDue({
      profile: PROFILE,
      weighIns,
      reviews,
      today: '2026-11-28',
      removedFrom,
    });

    // Then none runs: the removal left today's trend where it was
    expect(due).toBeUndefined();
  });

  it('runs today’s again on a removal when the review stands from a day before', () => {
    // Given yesterday's review, and a typo of 50 kg on the 27th removed from 82 kg on the 1st and
    // the 28th
    const reviews = [{ ...REVIEW, day: '2026-11-27' }];
    const removedFrom = [
      { day: '2026-11-01', kg: 82 },
      { day: '2026-11-27', kg: 50 },
      { day: '2026-11-28', kg: 82 },
    ];
    const weighIns = [
      { day: '2026-11-01', kg: 82 },
      { day: '2026-11-28', kg: 82 },
    ];

    // When it is asked whether a review is due, the typo just removed
    const due = reviewDue({
      profile: PROFILE,
      weighIns,
      reviews,
      today: '2026-11-28',
      removedFrom,
    });

    // Then a review dated today runs, set from the trend without the typo, 82 kg
    expect(due).toMatchObject({ day: '2026-11-28', trendKg: 82 });
  });

  it('runs none without a weigh-in, though the review today is held to waits for one', () => {
    // Given yesterday's review, held for no weigh-in, and a weigh-in on 1 November
    const reviews = [
      { ...REVIEW, day: '2026-11-27', basis: 'held' as const, heldReason: 'no weigh-in' as const },
    ];

    // When it is asked whether a review is due with nothing saved, as a change of details asks
    const due = reviewDue({
      profile: PROFILE,
      weighIns: [{ day: '2026-11-01', kg: 82 }],
      reviews,
      today: '2026-11-28',
    });

    // Then none runs
    expect(due).toBeUndefined();
  });

  it('runs none on a first weigh-in when the review today is held to waits for nothing', () => {
    // Given yesterday's reviews, one held for a thin log and one set from the seed, and today's
    // first weigh-in of 82 kg
    const thin = {
      ...REVIEW,
      day: '2026-11-27',
      basis: 'held' as const,
      heldReason: 'thin log' as const,
    };
    const seed = { ...REVIEW, day: '2026-11-27' };
    const weighIns = [
      { day: '2026-11-01', kg: 84 },
      { day: '2026-11-28', kg: 82 },
    ];

    // When it is asked whether a review is due after each, today's weigh-in just saved
    const due = [thin, seed].map((review) =>
      reviewDue({
        profile: PROFILE,
        weighIns,
        reviews: [review],
        today: '2026-11-28',
        weighedIn: 'first',
      }),
    );

    // Then none runs: the week's review stands
    expect(due).toEqual([undefined, undefined]);
  });

  it('runs one dated today by hand, and none by hand on a day that has one', () => {
    // Given a review on the 21st, and a weigh-in that day
    const reviews = [{ ...REVIEW, day: '2026-11-21' }];
    const weighIns = [{ day: '2026-11-21', kg: 82 }];

    // When a review is run by hand on the 25th, and on the 21st itself
    const byHand = (today: string) =>
      reviewDue({ profile: PROFILE, weighIns, reviews, today, byHand: true });
    const later = byHand('2026-11-25');
    const same = byHand('2026-11-21');

    // Then the first runs one dated the 25th, and the second none
    expect(later?.day).toBe('2026-11-25');
    expect(same).toBeUndefined();
  });

  it('runs none by hand on a day that has one, whatever reviews came before it', () => {
    // Given reviews on the 21st and the 25th
    const reviews = [
      { ...REVIEW, day: '2026-11-21' },
      { ...REVIEW, day: '2026-11-25' },
    ];

    // When a review is run by hand on the 25th
    const due = reviewDue({
      profile: PROFILE,
      weighIns: [{ day: '2026-11-25', kg: 82 }],
      reviews,
      today: '2026-11-25',
      byHand: true,
    });

    // Then none runs
    expect(due).toBeUndefined();
  });

  it('catches up with one dated today once the latest review is 7 days old', () => {
    // Given a review on the 21st
    const reviews = [{ ...REVIEW, day: '2026-11-21' }];

    // When the catch-up asks on the 28th
    const due = reviewDue({
      profile: PROFILE,
      weighIns: [{ day: '2026-11-21', kg: 82 }],
      reviews,
      today: '2026-11-28',
      catchUp: true,
    });

    // Then a review dated the 28th runs
    expect(due?.day).toBe('2026-11-28');
  });

  it('runs today’s review again at maintenance when the Goal ends, today having one with its deficit', () => {
    // Given a review of the 21st at 2400 kcal, and today's review of the 25th under a Goal at 1850
    const reviews = [
      { ...REVIEW, day: '2026-11-21' },
      { ...REVIEW, day: '2026-11-25', budgetKcal: 1850, basis: 'held' as const },
    ];
    const weighIns = [{ day: '2026-11-25', kg: 82 }];

    // When the Goal ends on the 25th, the user switching to maintenance
    const due = reviewDue({
      profile: PROFILE,
      weighIns,
      reviews,
      today: '2026-11-25',
      goalEnded: true,
    });

    // Then the 25th's review runs again with no Goal: the budget is the held 2400 kcal itself
    expect(due?.day).toBe('2026-11-25');
    expect(due?.budgetKcal).toBe(2400);
  });

  it('keeps the week’s maintenance when a Goal is set mid-week and the window cannot teach', () => {
    // Given a review of the 21st at 2400 kcal, a weigh-in on the 25th alone, and no entries
    const reviews = [{ ...REVIEW, day: '2026-11-21' }];
    const weighIns = [{ day: '2026-11-25', kg: 82 }];
    const goal = { setOn: '2026-11-25', startKg: 82, targetKg: 75, rateKgPerWeek: 0.5 };

    // When a Goal of 0.5 kg a week is set on the 25th
    const due = reviewDue({
      profile: PROFILE,
      weighIns,
      reviews,
      today: '2026-11-25',
      goal,
      goalSet: true,
    });

    // Then the 25th's review holds 2400 kcal, the budget 550 kcal under it
    expect(due?.basis).toBe('held');
    expect(due?.maintenanceKcal).toBe(2400);
    expect(due?.budgetKcal).toBe(1850);
  });

  it('runs a review that learns from the window’s entries', () => {
    // Given a review of the 15th, 100 kg then and 99 kg on the 29th, and 2000 kcal on ten days
    const reviews = [{ ...REVIEW, day: '2026-11-15' }];
    const weighIns = [
      { day: '2026-11-15', kg: 100 },
      { day: '2026-11-29', kg: 99 },
    ];
    const entries = [15, 16, 17, 18, 19, 20, 21, 22, 23, 24].map((d) => ({
      day: `2026-11-${d}`,
      calories: 2000,
    }));

    // When a review is run by hand on the 29th
    const due = reviewDue({
      profile: PROFILE,
      weighIns,
      reviews,
      entries,
      today: '2026-11-29',
      byHand: true,
    });

    // Then its maintenance is learnt: 2000 kcal plus a kilo lost over 14 days
    expect(due?.basis).toBe('adaptive');
    expect(due?.maintenanceKcal).toBeCloseTo(2550, 2);
  });

  it('reduces a Goal’s deficit at the floor under a learnt maintenance too', () => {
    // Given the learning fortnight above (2550 kcal learnt) and a Goal of 1.5 kg a week, 1650 kcal a day
    const weighIns = [
      { day: '2026-11-15', kg: 100 },
      { day: '2026-11-29', kg: 99 },
    ];
    const entries = [15, 16, 17, 18, 19, 20, 21, 22, 23, 24].map((d) => ({
      day: `2026-11-${d}`,
      calories: 2000,
    }));
    const goal = { setOn: '2026-11-01', startKg: 101, targetKg: 90, rateKgPerWeek: 1.5 };

    // When the review is run on the 29th
    const review = newReview(PROFILE, weighIns, '2026-11-29', goal, {
      reviews: [{ ...REVIEW, day: '2026-11-15' }],
      entries,
    });

    // Then the learnt maintenance carries only 1550 kcal of it: the budget is the floor
    expect(review.basis).toBe('adaptive');
    expect(review.budgetKcal).toBe(1000);
  });

  it('runs none on a day with no weigh-in on or before it', () => {
    // Given a profile, no review, and a weigh-in only on the 30th (the clock since set back)
    const weighIns = [{ day: '2026-11-30', kg: 82 }];

    // When it is asked on the 28th whether a review is due
    const due = reviewDue({ profile: PROFILE, weighIns, reviews: [], today: '2026-11-28' });

    // Then none is, rather than one set from no weight
    expect(due).toBeUndefined();
  });

  it('runs none for a review a week old unless the catch-up asks', () => {
    // Given a review on the 21st
    const reviews = [{ ...REVIEW, day: '2026-11-21' }];

    // When it is asked on the 28th whether a review is due, for no reason
    const due = reviewDue({
      profile: PROFILE,
      weighIns: [{ day: '2026-11-21', kg: 82 }],
      reviews,
      today: '2026-11-28',
    });

    // Then none runs
    expect(due).toBeUndefined();
  });

  it('catches up with none while the latest review is 6 days old', () => {
    // Given a review on the 22nd
    const reviews = [{ ...REVIEW, day: '2026-11-22' }];

    // When the catch-up asks on the 28th
    const due = reviewDue({
      profile: PROFILE,
      weighIns: [{ day: '2026-11-22', kg: 82 }],
      reviews,
      today: '2026-11-28',
      catchUp: true,
    });

    // Then none runs
    expect(due).toBeUndefined();
  });

  it('judges the catch-up from the latest review on or before today, leaving one dated after it alone', () => {
    // Given a review on the 14th, and one dated the 30th (the clock since set back)
    const reviews = [
      { ...REVIEW, day: '2026-11-14' },
      { ...REVIEW, day: '2026-11-30' },
    ];

    // When the catch-up asks on the 28th
    const due = reviewDue({
      profile: PROFILE,
      weighIns: [{ day: '2026-11-14', kg: 82 }],
      reviews,
      today: '2026-11-28',
      catchUp: true,
    });

    // Then the 14th's, two weeks old, makes one due today
    expect(due?.day).toBe('2026-11-28');
  });

  it('runs none from details whose seeded maintenance is not above 0', () => {
    // Given a woman of 30 and 1 cm, weighed at 20 kg: a seed of 1.4 × (200 + 6.25 − 150 − 161)
    const profile = {
      sex: 'female',
      born: '1996-11-28',
      heightCm: 1,
    } as const;
    const weighIns = [{ day: '2026-11-28', kg: 20 }];

    // When it is asked whether the first review is due
    const due = reviewDue({ profile, weighIns, reviews: [], today: '2026-11-28' });

    // Then none is, rather than a budget below nothing
    expect(due).toBeUndefined();
  });

  it('runs none from details that seed a maintenance of exactly 0', () => {
    // Given a man of 46 and 4 cm, weighed at 20 kg: a seed of 1.4 × (200 + 25 − 230 + 5)
    const profile = { sex: 'male', born: '1980-11-28', heightCm: 4 } as const;
    const weighIns = [{ day: '2026-11-28', kg: 20 }];

    // When it is asked whether the first review is due
    const due = reviewDue({ profile, weighIns, reviews: [], today: '2026-11-28' });

    // Then none is
    expect(due).toBeUndefined();
  });

  it('runs today’s again when a Goal is set, with the Goal’s deficit', () => {
    // Given yesterday's review, and a Goal of 0.5 kg a week (550 kcal a day) set today
    const reviews = [{ ...REVIEW, day: '2026-11-27' }];
    const weighIns = [{ day: '2026-11-27', kg: 82 }];
    const goal = { setOn: '2026-11-28', startKg: 82, targetKg: 75, rateKgPerWeek: 0.5 };

    // When it is asked whether a review is due, the Goal just set
    const due = reviewDue({
      profile: PROFILE,
      weighIns,
      reviews,
      today: '2026-11-28',
      goal,
      goalSet: true,
    });

    // Then today's runs, its budget 550 kcal under maintenance
    expect(due?.day).toBe('2026-11-28');
    expect(due?.budgetKcal).toBeCloseTo((due?.maintenanceKcal ?? 0) - 550, 10);
  });
});

const REVIEW = {
  basis: 'seed' as const,
  trendKg: 82,
  maintenanceKcal: 2400,
  budgetKcal: 2400,
  proteinFloorG: 164,
};

describe('reviewFor', () => {
  it('holds a day to the latest review on or before it, and none before the first', () => {
    // Given reviews on the 20th and the 27th
    const reviews = [
      { ...REVIEW, day: '2026-11-20' },
      { ...REVIEW, day: '2026-11-27', budgetKcal: 2300 },
    ];

    // When the 19th, the 20th, the 26th and the 28th ask for theirs
    const held = ['2026-11-19', '2026-11-20', '2026-11-26', '2026-11-28'].map(
      (day) => reviewFor(reviews, day)?.day,
    );

    // Then each has the latest on or before it, and the 19th none
    expect(held).toEqual([undefined, '2026-11-20', '2026-11-20', '2026-11-27']);
  });

  it('holds a day to the latest review by its date, whatever order they come in', () => {
    // Given the 27th's review handed over before the 20th's
    const reviews = [
      { ...REVIEW, day: '2026-11-27' },
      { ...REVIEW, day: '2026-11-20' },
    ];

    // When the 28th asks for its review
    const held = reviewFor(reviews, '2026-11-28');

    // Then it is the 27th's
    expect(held?.day).toBe('2026-11-27');
  });
});

const PROFILE = { sex: 'male', born: '1984-03-14', heightCm: 181 } as const;

describe('maintenanceOn', () => {
  it('is the seed on a day from the trend of the weigh-ins, and nothing without one', () => {
    // Given a man of 181 cm born on 28 November 1996, weighed at 82 kg
    const man = { sex: 'male', born: '1996-11-28', heightCm: 181 } as const;

    // When his maintenance on 28 November 2026 is asked, and with no weigh-ins
    const seeded = maintenanceOn(man, [{ day: '2026-11-28', kg: 82 }], '2026-11-28');
    const none = maintenanceOn(man, [], '2026-11-28');

    // Then it is 2528.75 kcal, and there is none without a weigh-in
    expect(seeded).toBe(2528.75);
    expect(none).toBeUndefined();
  });
});

describe('newReview', () => {
  it('sets the budget at the seeded maintenance and the floor at 2 g a kilo of trend, unrounded', () => {
    // Given a man of 181 cm, 42, with weigh-ins of 82 kg and 80 kg a day apart (a trend of 81.8 kg)
    const weighIns = [
      { day: '2026-11-27', kg: 82 },
      { day: '2026-11-28', kg: 80 },
    ];

    // When the review is run on 28 November 2026
    const review = newReview(PROFILE, weighIns, '2026-11-28');

    // Then it is dated that day, from the trend, with no Goal's deficit
    const maintenance = (818 + 1131.25 - 210 + 5) * 1.4;
    expect(review.day).toBe('2026-11-28');
    expect(review.trendKg).toBeCloseTo(81.8, 10);
    expect(review.maintenanceKcal).toBeCloseTo(maintenance, 10);
    expect(review.budgetKcal).toBeCloseTo(maintenance, 10);
    expect(review.proteinFloorG).toBeCloseTo(163.6, 10);
  });

  it('holds the review before it, with the reason, where its window cannot teach', () => {
    // Given a review of the 21st at 2400 kcal, a weigh-in on the 28th alone, and no entries
    const reviews = [{ ...REVIEW, day: '2026-11-21' }];
    const weighIns = [{ day: '2026-11-28', kg: 82 }];

    // When the review of the 28th is run
    const review = newReview(PROFILE, weighIns, '2026-11-28', undefined, { reviews, entries: [] });

    // Then it holds 2400 kcal for a short history, and its budget is that maintenance
    expect(review.basis).toBe('held');
    expect(review.heldReason).toBe('short history');
    expect(review.maintenanceKcal).toBe(2400);
    expect(review.budgetKcal).toBe(2400);
  });

  it('reads no weigh-in dated after its own day', () => {
    // Given weigh-ins of 80 kg on the 25th and 90 kg on the 28th
    const weighIns = [
      { day: '2026-11-25', kg: 80 },
      { day: '2026-11-28', kg: 90 },
    ];

    // When the review for the 25th is run
    const review = newReview(PROFILE, weighIns, '2026-11-25');

    // Then its trend is the 25th's alone
    expect(review.trendKg).toBe(80);
  });

  it('keeps that its maintenance is the Formula seed', () => {
    // Given a profile and a weigh-in
    const weighIns = [{ day: '2026-11-28', kg: 82 }];

    // When the review is run
    const review = newReview(PROFILE, weighIns, '2026-11-28');

    // Then its basis is the seed
    expect(review.basis).toBe('seed');
  });

  it('refuses to set targets with no weigh-in to set them from', () => {
    // Given a profile and no weigh-ins
    const weighIns: never[] = [];

    // When a review is run
    const running = () => newReview(PROFILE, weighIns, '2026-11-28');

    // Then it is refused, rather than set from no weight
    expect(running).toThrow('A review needs a weigh-in');
  });

  it('sets the budget at maintenance less the Goal’s daily deficit', () => {
    // Given a man of 181 cm, 42, weighed at 82 kg, and a Goal of 0.5 kg a week (550 kcal a day)
    const weighIns = [{ day: '2026-11-28', kg: 82 }];
    const goal = { setOn: '2026-11-28', startKg: 82, targetKg: 75, rateKgPerWeek: 0.5 };

    // When the review is run on 28 November 2026
    const review = newReview(PROFILE, weighIns, '2026-11-28', goal);

    // Then the budget is 550 kcal under maintenance
    expect(review.budgetKcal).toBeCloseTo(review.maintenanceKcal - 550, 10);
  });

  it('reduces the Goal’s deficit at the 1000 kcal floor when maintenance cannot carry it all', () => {
    // Given a woman of 150 cm, 86, weighed at 40 kg (maintenance 1045.1 kcal), and a Goal of
    // 1.5 kg a week, a deficit of 1650 kcal a day
    const profile = {
      sex: 'female',
      born: '1940-11-28',
      heightCm: 150,
    } as const;
    const weighIns = [{ day: '2026-11-28', kg: 40 }];
    const goal = { setOn: '2026-11-01', startKg: 45, targetKg: 38, rateKgPerWeek: 1.5 };

    // When the review is run on 28 November 2026
    const review = newReview(profile, weighIns, '2026-11-28', goal);

    // Then only 45.1 kcal of the deficit is taken, and the budget is the floor
    expect(review.maintenanceKcal).toBeCloseTo(1045.1, 10);
    expect(review.budgetKcal).toBe(1000);
  });

  it('takes no deficit where maintenance is already under the floor: the budget is maintenance', () => {
    // Given a woman of 145 cm, 90, weighed at 38 kg (maintenance 945.35 kcal), and a Goal of
    // 0.5 kg a week
    const profile = {
      sex: 'female',
      born: '1936-11-28',
      heightCm: 145,
    } as const;
    const weighIns = [{ day: '2026-11-28', kg: 38 }];
    const goal = { setOn: '2026-11-01', startKg: 42, targetKg: 36, rateKgPerWeek: 0.5 };

    // When the review is run on 28 November 2026
    const review = newReview(profile, weighIns, '2026-11-28', goal);

    // Then the budget is maintenance, under the floor but never under maintenance
    expect(review.maintenanceKcal).toBeCloseTo(945.35, 10);
    expect(review.budgetKcal).toBe(review.maintenanceKcal);
  });
});

describe('targetsChanged', () => {
  it('gives the budget’s move, rounded to the whole, when the review today stands on moved it', () => {
    // Given a review of the 21st at 2000.4 kcal, then the 28th's at 2050.6 kcal, both floors 164 g
    const reviews = [
      { ...REVIEW, day: '2026-11-21', budgetKcal: 2000.4 },
      { ...REVIEW, day: '2026-11-28', budgetKcal: 2050.6 },
    ];

    // When it is asked on the 28th what changed
    const changed = targetsChanged(reviews, '2026-11-28');

    // Then the budget moved from 2000 to 2051 kcal, and the floor not at all
    expect(changed).toEqual({ day: '2026-11-28', budgetKcal: { from: 2000, to: 2051 } });
  });

  it('gives the floor’s move alone when the budget held', () => {
    // Given floors of 164 g and then 160.4 g, the budget 2400 kcal both times
    const reviews = [
      { ...REVIEW, day: '2026-11-21' },
      { ...REVIEW, day: '2026-11-28', proteinFloorG: 160.4 },
    ];

    // When it is asked on the 28th what changed
    const changed = targetsChanged(reviews, '2026-11-28');

    // Then the floor moved from 164 to 160 g, and the budget is not said
    expect(changed).toEqual({ day: '2026-11-28', proteinFloorG: { from: 164, to: 160 } });
  });

  it('gives nothing when neither figure moved once rounded', () => {
    // Given budgets of 2400 and 2400.4 kcal, and floors of 164 and 163.8 g
    const reviews = [
      { ...REVIEW, day: '2026-11-21' },
      { ...REVIEW, day: '2026-11-28', budgetKcal: 2400.4, proteinFloorG: 163.8 },
    ];

    // When it is asked on the 28th what changed
    const changed = targetsChanged(reviews, '2026-11-28');

    // Then there is nothing to tell
    expect(changed).toBeUndefined();
  });

  it('reads the two reviews standing on today, leaving one dated after it alone', () => {
    // Given reviews of the 21st at 2000 kcal, the 28th at 2050 kcal, and the 30th (clock set back)
    const reviews = [
      { ...REVIEW, day: '2026-11-21', budgetKcal: 2000 },
      { ...REVIEW, day: '2026-11-28', budgetKcal: 2050 },
      { ...REVIEW, day: '2026-11-30', budgetKcal: 2100 },
    ];

    // When it is asked on the 28th what changed
    const changed = targetsChanged(reviews, '2026-11-28');

    // Then it is the 28th's move from the 21st's
    expect(changed).toEqual({ day: '2026-11-28', budgetKcal: { from: 2000, to: 2050 } });
  });

  it('gives nothing for a review whose card was closed', () => {
    // Given the 28th's review moved the budget, and its card closed
    const reviews = [
      { ...REVIEW, day: '2026-11-21', budgetKcal: 2000 },
      { ...REVIEW, day: '2026-11-28', budgetKcal: 2050 },
    ];

    // When it is asked on the 28th what changed
    const changed = targetsChanged(reviews, '2026-11-28', ['2026-11-28']);

    // Then there is nothing to tell
    expect(changed).toBeUndefined();
  });

  it('gives nothing after the first review, which has none before it', () => {
    // Given the first review alone
    const reviews = [{ ...REVIEW, day: '2026-11-28' }];

    // When it is asked on the 28th what changed
    const changed = targetsChanged(reviews, '2026-11-28');

    // Then there is nothing to tell
    expect(changed).toBeUndefined();
  });
});
