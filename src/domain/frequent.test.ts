import { frequentFoods, frequentWindow, nothingLogged, rankFrequent } from './frequent';

describe('frequentFoods', () => {
  it('gives the ranked foods themselves, leaving out one no longer kept', () => {
    // Given foods 1 and 2 kept, and tallies for 2, 9 (deleted since) and 1
    const foods = [
      { id: 1, name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } },
      { id: 2, name: 'Skyr', macros: { protein: 11, carbohydrate: 4, fat: 0 } },
    ];
    const tallies = [
      { foodId: 2, count: 5, latestDay: '2026-12-01' },
      { foodId: 9, count: 4, latestDay: '2026-12-01' },
      { foodId: 1, count: 3, latestDay: '2026-12-01' },
    ];

    // When the frequent foods are given
    const frequent = frequentFoods(tallies, foods);

    // Then they are Skyr then Oats, the deleted one gone
    expect(frequent.map(({ name }) => name)).toEqual(['Skyr', 'Oats']);
  });

  it('still gives ten when one logged more than them all is deleted', () => {
    // Given foods 1 to 11 kept, food n logged n times, and food 12, deleted since, logged most
    const foods = Array.from({ length: 11 }, (_, i) => ({ id: i + 1 }));
    const tallies = [
      ...foods.map(({ id }) => ({ foodId: id, count: id, latestDay: '2026-12-01' })),
      { foodId: 12, count: 20, latestDay: '2026-12-01' },
    ];

    // When the frequent foods are given
    const frequent = frequentFoods(tallies, foods);

    // Then they are the ten kept foods logged most, 11 down to 2
    expect(frequent.map(({ id }) => id)).toEqual([11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
  });
});

describe('nothingLogged', () => {
  it('is false for a window whose only Food logged is held back, which was still logged', () => {
    // Given one tally, of food 9, Retired since and so held back from Log
    const tallies = [{ foodId: 9, count: 2, latestDay: '2026-12-01' }];

    // When it is asked whether nothing was logged
    const nothing = nothingLogged(tallies);

    // Then something was
    expect(nothing).toBe(false);
  });
});

describe('frequentWindow', () => {
  it('is the 30 days ending today, both ends counted', () => {
    // Given today, 2 December
    const today = '2026-12-02';

    // When the window is given
    const window = frequentWindow(today);

    // Then it runs from 3 November to today: 30 days
    expect(window).toEqual({ from: '2026-11-03', to: '2026-12-02' });
  });
});

describe('rankFrequent', () => {
  it('ranks foods by how many times they were logged, most first', () => {
    // Given three foods logged 2, 5 and 3 times
    const tallies = [
      { foodId: 1, count: 2, latestDay: '2026-12-01' },
      { foodId: 2, count: 5, latestDay: '2026-12-01' },
      { foodId: 3, count: 3, latestDay: '2026-12-01' },
    ];

    // When they are ranked
    const ranked = rankFrequent(tallies);

    // Then the most logged comes first
    expect(ranked).toEqual([2, 3, 1]);
  });

  it('ranks foods logged as often by which was logged latest', () => {
    // Given two foods logged twice each, one last on the 1st and one on the 2nd
    const tallies = [
      { foodId: 1, count: 2, latestDay: '2026-12-01' },
      { foodId: 2, count: 2, latestDay: '2026-12-02' },
    ];

    // When they are ranked
    const ranked = rankFrequent(tallies);

    // Then the one logged latest comes first
    expect(ranked).toEqual([2, 1]);
  });

  it('ranks foods logged as often and as lately by which was added first', () => {
    // Given foods 7 and 3 each logged twice, last on the same day, 7 given first
    const tallies = [
      { foodId: 7, count: 2, latestDay: '2026-12-02' },
      { foodId: 3, count: 2, latestDay: '2026-12-02' },
    ];

    // When they are ranked
    const ranked = rankFrequent(tallies);

    // Then the one added first, the lower id, comes first
    expect(ranked).toEqual([3, 7]);
  });

  it('keeps ten', () => {
    // Given eleven foods, food n logged n times
    const tallies = Array.from({ length: 11 }, (_, i) => ({
      foodId: i + 1,
      count: i + 1,
      latestDay: '2026-12-01',
    }));

    // When they are ranked
    const ranked = rankFrequent(tallies);

    // Then the ten logged most are kept, and the one logged least is not
    expect(ranked).toEqual([11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
  });
});
