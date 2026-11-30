import { heldLine } from './heldWords';

describe('heldLine', () => {
  it('says the budget is held, with the remedy for each reason, the reference’s words', () => {
    // Given each reason a maintenance is held for
    const reasons = ['log and scale disagree', 'short history', 'thin log', 'no weigh-in'] as const;

    // When each is put in words
    const lines = reasons.map(heldLine);

    // Then each line says what would let it learn again, MacroPilot for the reference's name
    expect(lines).toEqual([
      'Your calorie budget is being held steady. Your logged food and your weight do not line up yet — keep logging and weighing, and MacroPilot can adapt it again.',
      'Your calorie budget is being held steady. Keep weighing in — MacroPilot needs a fortnight of readings to adapt it.',
      'Your calorie budget is being held steady. Log more of the food you eat and MacroPilot can adapt it again.',
      'Your calorie budget is being held steady. Weigh in once and MacroPilot can adapt it again.',
    ]);
  });
});
