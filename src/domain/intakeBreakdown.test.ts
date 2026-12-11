import { breakdownOver, intakeBreakdown, intakeWindow } from './intakeBreakdown';

describe('intakeWindow', () => {
  it('runs the last 7 days from the sixth day before today to today', () => {
    // Given today, Friday 11 December
    // When the last 7 days' window is given
    const window = intakeWindow('2026-12-11', 'week');

    // Then it is Saturday 5 December to today, seven days
    expect(window).toEqual({ from: '2026-12-05', to: '2026-12-11', days: 7 });
  });

  it('runs today’s window over today alone', () => {
    // Given today, Friday 11 December
    // When today's window is given
    const window = intakeWindow('2026-12-11', 'today');

    // Then it is today, one day
    expect(window).toEqual({ from: '2026-12-11', to: '2026-12-11', days: 1 });
  });
});

describe('intakeBreakdown', () => {
  it('sums a Food’s Weighed Entries into one share, biggest first', () => {
    // Given Oats logged twice, 150 and 120 kcal, and Skyr once at 200 kcal
    const entries = [
      { day: '2026-12-10', foodId: 1, grams: 40, calories: 150, protein: 5, name: 'Oats' },
      { day: '2026-12-10', foodId: 2, grams: 200, calories: 200, protein: 22, name: 'Skyr' },
      { day: '2026-12-11', foodId: 1, grams: 32, calories: 120, protein: 4, name: 'Oats' },
    ];

    // When the breakdown is given
    const { shares } = intakeBreakdown(entries);

    // Then Oats is one share of 270 kcal, ahead of Skyr's 200
    expect(shares.map(({ name, calories }) => [name, calories])).toEqual([
      ['Oats', 270],
      ['Skyr', 200],
    ]);
  });

  it('makes one share of estimates whose labels differ only in case, under the first spelling', () => {
    // Given *Pizza slice* at 300 kcal, then *pizza Slice* at 280, and Oats at 150
    const entries = [
      { day: '2026-12-10', label: 'Pizza slice', calories: 300, name: 'Pizza slice' },
      { day: '2026-12-10', foodId: 1, grams: 40, calories: 150, protein: 5, name: 'Oats' },
      { day: '2026-12-11', label: 'pizza Slice', calories: 280, name: 'pizza Slice' },
    ];

    // When the breakdown is given
    const { shares } = intakeBreakdown(entries);

    // Then *Pizza slice* is one share of 580 kcal, ahead of Oats
    expect(shares.map(({ name, calories }) => [name, calories])).toEqual([
      ['Pizza slice', 580],
      ['Oats', 150],
    ]);
  });

  it('keeps estimates of different labels in shares of their own', () => {
    // Given *Curry* at 600 kcal and *Pizza* at 500
    const entries = [
      { day: '2026-12-10', label: 'Curry', calories: 600, name: 'Curry' },
      { day: '2026-12-11', label: 'Pizza', calories: 500, name: 'Pizza' },
    ];

    // When the breakdown is given
    const { shares } = intakeBreakdown(entries);

    // Then each is its own share
    expect(shares.map(({ name, calories }) => [name, calories])).toEqual([
      ['Curry', 600],
      ['Pizza', 500],
    ]);
  });

  it('sums a share’s protein where every Entry in it states it', () => {
    // Given Oats logged twice, with 5 g and 4 g of protein
    const entries = [
      { day: '2026-12-10', foodId: 1, grams: 40, calories: 150, protein: 5, name: 'Oats' },
      { day: '2026-12-11', foodId: 1, grams: 32, calories: 120, protein: 4, name: 'Oats' },
    ];

    // When the breakdown is given
    const { shares } = intakeBreakdown(entries);

    // Then Oats has 9 g of protein
    expect(shares[0]?.protein).toBe(9);
  });

  it('leaves a share’s protein Not stated where one of its Entries states none', () => {
    // Given *Curry* estimated twice, once with 30 g of protein and once with none stated
    const entries = [
      { day: '2026-12-10', label: 'Curry', calories: 600, protein: 30, name: 'Curry' },
      { day: '2026-12-11', label: 'Curry', calories: 500, name: 'Curry' },
    ];

    // When the breakdown is given
    const { shares } = intakeBreakdown(entries);

    // Then its protein is Not stated, never the 30 g that is only part of it
    expect(shares[0]?.protein).toBeUndefined();
  });

  it('marks a share of estimates as estimated, and a Food’s as not', () => {
    // Given *Curry* estimated at 600 kcal, and Oats weighed at 150
    const entries = [
      { day: '2026-12-10', label: 'Curry', calories: 600, name: 'Curry' },
      { day: '2026-12-10', foodId: 1, grams: 40, calories: 150, protein: 5, name: 'Oats' },
    ];

    // When the breakdown is given
    const { shares } = intakeBreakdown(entries);

    // Then Curry is estimated and Oats is not
    expect(shares.map(({ name, estimated }) => [name, estimated])).toEqual([
      ['Curry', true],
      ['Oats', false],
    ]);
  });

  it('keys a Food and an estimate of the same name apart', () => {
    // Given a Food *Curry* weighed at 500 kcal, and an estimate labelled *Curry* at 600
    const entries = [
      { day: '2026-12-10', foodId: 1, grams: 400, calories: 500, protein: 20, name: 'Curry' },
      { day: '2026-12-10', label: 'Curry', calories: 600, name: 'Curry' },
    ];

    // When the breakdown is given
    const { shares } = intakeBreakdown(entries);

    // Then the two shares, both named Curry, carry two keys
    expect(new Set(shares.map(({ key }) => key)).size).toBe(2);
  });

  it('gives the window’s Calories, every share summed', () => {
    // Given *Curry* at 600 kcal, and Oats at 150.5 and 120
    const entries = [
      { day: '2026-12-10', label: 'Curry', calories: 600, name: 'Curry' },
      { day: '2026-12-10', foodId: 1, grams: 40, calories: 150.5, protein: 5, name: 'Oats' },
      { day: '2026-12-11', foodId: 1, grams: 32, calories: 120, protein: 4, name: 'Oats' },
    ];

    // When the breakdown is given
    const { calories } = intakeBreakdown(entries);

    // Then the window's Calories are 870.5, unrounded
    expect(calories).toBe(870.5);
  });

  it('counts the days with an Entry', () => {
    // Given two Entries on the 10th and one on the 11th
    const entries = [
      { day: '2026-12-10', label: 'Curry', calories: 600, name: 'Curry' },
      { day: '2026-12-10', foodId: 1, grams: 40, calories: 150, protein: 5, name: 'Oats' },
      { day: '2026-12-11', foodId: 1, grams: 32, calories: 120, protein: 4, name: 'Oats' },
    ];

    // When the breakdown is given
    const { daysLogged } = intakeBreakdown(entries);

    // Then two days are logged
    expect(daysLogged).toBe(2);
  });

  it('gives each share’s percent of the window’s Calories, unrounded', () => {
    // Given *Curry* at 600 kcal and Oats at 200
    const entries = [
      { day: '2026-12-10', label: 'Curry', calories: 600, name: 'Curry' },
      { day: '2026-12-10', foodId: 1, grams: 40, calories: 200, protein: 5, name: 'Oats' },
    ];

    // When the breakdown is given
    const { shares } = intakeBreakdown(entries);

    // Then Curry is 600 ÷ 800 = 75% and Oats 25%
    expect(shares.map(({ percent }) => percent)).toEqual([75, 25]);
  });

  it('gives no percent in a window whose Entries sum to 0 kcal', () => {
    // Given only water, weighed at 0 kcal
    const entries = [
      { day: '2026-12-10', foodId: 3, grams: 500, calories: 0, protein: 0, name: 'Water' },
    ];

    // When the breakdown is given
    const { shares } = intakeBreakdown(entries);

    // Then Water is listed, with its percent Not stated rather than 0 ÷ 0
    expect(shares.map(({ name, percent }) => [name, percent])).toEqual([['Water', undefined]]);
  });

  it('gives no length in a window whose Entries sum to 0 kcal, so no bar is drawn', () => {
    // Given only water, weighed at 0 kcal
    const entries = [
      { day: '2026-12-10', foodId: 3, grams: 500, calories: 0, protein: 0, name: 'Water' },
    ];

    // When the breakdown is given
    const { shares } = intakeBreakdown(entries);

    // Then Water's length is Not stated rather than 0 ÷ 0
    expect(shares.map(({ ofLargest }) => ofLargest)).toEqual([undefined]);
  });

  it('gives each share’s length against the largest share', () => {
    // Given *Curry* at 600 kcal, Oats at 150 and Water at 0
    const entries = [
      { day: '2026-12-10', label: 'Curry', calories: 600, name: 'Curry' },
      { day: '2026-12-10', foodId: 1, grams: 40, calories: 150, protein: 5, name: 'Oats' },
      { day: '2026-12-10', foodId: 3, grams: 500, calories: 0, protein: 0, name: 'Water' },
    ];

    // When the breakdown is given
    const { shares } = intakeBreakdown(entries);

    // Then Curry is the whole length, Oats 150 ÷ 600 of it, and Water none
    expect(shares.map(({ ofLargest }) => ofLargest)).toEqual([1, 0.25, 0]);
  });
});

describe('breakdownOver', () => {
  it('breaks down today’s Entries alone over Today, from the week’s', () => {
    // Given *Curry* yesterday at 600 kcal and Oats today at 150
    const week = [
      { day: '2026-12-10', label: 'Curry', calories: 600, name: 'Curry' },
      { day: '2026-12-11', foodId: 1, grams: 40, calories: 150, protein: 5, name: 'Oats' },
    ];

    // When the breakdown over Today is given, today the 11th
    const { shares } = breakdownOver(week, '2026-12-11', 'today');

    // Then only Oats is in it
    expect(shares.map(({ name }) => name)).toEqual(['Oats']);
  });

  it('counts no days logged over Today, where there is one day to count', () => {
    // Given Oats today
    const week = [
      { day: '2026-12-11', foodId: 1, grams: 40, calories: 150, protein: 5, name: 'Oats' },
    ];

    // When the breakdown over Today is given
    const { daysLogged } = breakdownOver(week, '2026-12-11', 'today');

    // Then its days logged are Not stated, not 1 of 1
    expect(daysLogged).toBeUndefined();
  });
});
