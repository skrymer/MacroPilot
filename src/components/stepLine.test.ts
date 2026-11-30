import { stepLine } from './stepLine';

const BOX = { width: 112, height: 120, inset: 6 };

describe('stepLine', () => {
  it('holds each budget until the next, the highest at the top inset and the lowest at the foot', () => {
    // Given budgets of 2000, 2100 and 2050 kcal, oldest first, in a box 112 wide and 120 high
    const budgets = [2000, 2100, 2050];

    // When the line is drawn
    const line = stepLine(budgets, BOX);

    // Then it steps at each review, spread across the width inside the inset
    expect(line.points).toBe('6,114 56,114 56,6 106,6 106,60');
    expect(line.newest).toEqual({ x: 106, y: 60 });
  });

  it('stands a flat line in the middle of the box', () => {
    // Given two budgets of 2000 kcal
    const budgets = [2000, 2000];

    // When the line is drawn
    const line = stepLine(budgets, BOX);

    // Then it runs across at half the height
    expect(line.points).toBe('6,60 106,60 106,60');
  });

  it('stands a single budget as one point in the middle of the box', () => {
    // Given one budget of 2000 kcal
    const budgets = [2000];

    // When the line is drawn
    const line = stepLine(budgets, BOX);

    // Then its one point, the newest, is the box's centre
    expect(line.points).toBe('56,60');
    expect(line.newest).toEqual({ x: 56, y: 60 });
  });
});
