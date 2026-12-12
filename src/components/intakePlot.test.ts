import { barHue, intakePlot } from './intakePlot';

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

  it('steps the budget across each day a review held, and draws none before the first', () => {
    // Given a day before any review, then a day held to 2,000 kcal and one to 1,000 kcal
    const { budget } = intakePlot([{}, { budgetKcal: 2000 }, { budgetKcal: 1000 }], BOX);

    // When the budget's steps are read

    // Then the days at x 54 and 104 each hold a step half a day's 50 dp to either side, cut at the
    // box's edge: 2,000 kcal at y 60 from x 29 to 79, and 1,000 kcal at y 80 from x 79 to 108
    expect(budget).toEqual([
      { x1: 29, x2: 79, y: 60 },
      { x1: 79, x2: 108, y: 80 },
    ]);
  });

  it('centres each bar on its day, as wide as its share of the plot less a 2 dp gap', () => {
    // Given three days across 128 dp with 4 dp at each end, so at x 4, 64 and 124
    const { bars } = intakePlot([{ calories: 1 }, { calories: 1 }, { calories: 1 }], {
      ...BOX,
      width: 128,
    });

    // When the middle bar is read

    // Then it is (128 − 8) ÷ 3 − 2 = 38 dp wide, from 64 − 19 = 45
    expect(bars[1]).toMatchObject({ x: 45, width: 38 });
  });
});

describe('barHue', () => {
  it('hues a logged day by its standing against its budget', () => {
    // Given days within, slightly over and over budget
    const days = [
      { calories: 1900, standing: 'within' as const },
      { calories: 2100, standing: 'slightly over' as const },
      { calories: 2500, standing: 'over budget' as const },
    ];

    // When their hues are read
    const hues = days.map(barHue);

    // Then each is its standing's colour, as Today's ring has them
    expect(hues).toEqual(['within', 'slightly-over', 'over']);
  });

  it('hues a day logged before the first review, judged by no budget, in ink-mid', () => {
    // Given 2,600 kcal on a day no review held
    // When its hue is read
    const hue = barHue({ calories: 2600 });

    // Then it is ink-mid, no standing's colour
    expect(hue).toBe('ink-mid');
  });

  it('hues a day not logged as a line, though a budget held it', () => {
    // Given a day held to 2,000 kcal with nothing logged
    // When its hue is read
    const hue = barHue({ budgetKcal: 2000 });

    // Then it is the line's colour, a tick and no bar
    expect(hue).toBe('line');
  });
});
