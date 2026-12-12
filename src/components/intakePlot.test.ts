import { intakePlot } from './intakePlot';

/** Three days across 108 dp with 4 dp at each end, so at x 4, 54 and 104; bars from y 100 up to y 60. */
const BOX = { width: 108, inset: 4, foot: 100, band: 40 };

describe('intakePlot', () => {
  it('stands each logged day’s bar as tall as its Calories, the most at the top of the band', () => {
    // Given 2,000 kcal, a day not logged, and 1,000 kcal, before any review
    const { bars } = intakePlot([{ calories: 2000 }, {}, { calories: 1000 }], BOX);

    // When the bars' tops are read

    // Then 2,000 kcal reaches y 60, the band's top, and 1,000 kcal half way, y 80
    expect(bars[0]?.top).toBe(60);
    expect(bars[2]?.top).toBe(80);
  });

  it('stands a short tick on a day not logged, never a bar of 0', () => {
    // Given 2,000 kcal, a day not logged, and 1,000 kcal
    const { bars } = intakePlot([{ calories: 2000 }, {}, { calories: 1000 }], BOX);

    // When the second day's mark is read

    // Then it rises 2 dp from the foot, to y 98, where 0 kcal would rise none
    expect(bars[1]?.top).toBe(98);
  });

  it('scales the bars to hold a budget above every day’s Calories', () => {
    // Given 1,000 kcal and 1,500 kcal on two days held to a budget of 2,000 kcal
    const { bars } = intakePlot(
      [
        { calories: 1000, budgetKcal: 2000 },
        { calories: 1500, budgetKcal: 2000 },
      ],
      BOX,
    );

    // When the bars' tops are read

    // Then 2,000 kcal is the band's top, so 1,000 kcal reaches y 80 and 1,500 kcal y 70
    expect(bars.map(({ top }) => top)).toEqual([80, 70]);
  });
});
