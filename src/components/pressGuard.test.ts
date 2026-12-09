import { pressGuard } from './pressGuard';

describe('pressGuard', () => {
  it('passes on a press made by a touch that did not drag', () => {
    // Given a guard over a row's press, and a touch on the row
    const opened: string[] = [];
    const guard = pressGuard();
    guard.touched();

    // When the row is pressed
    guard.press(() => opened.push('Edit ingredient'))();

    // Then the press is passed on
    expect(opened).toEqual(['Edit ingredient']);
  });
});
