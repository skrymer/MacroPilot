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

  it('holds back a press made by a touch that started a swipe', () => {
    // Given a touch on the row that has started to swipe it
    const opened: string[] = [];
    const guard = pressGuard();
    guard.touched();
    guard.swiped();

    // When the row is pressed as the touch lifts
    guard.press(() => opened.push('Edit ingredient'))();

    // Then nothing opens
    expect(opened).toEqual([]);
  });

  it('passes a press again on the next touch after a swipe', () => {
    // Given a touch that swiped the row, and then a new touch on it
    const opened: string[] = [];
    const guard = pressGuard();
    guard.touched();
    guard.swiped();
    guard.touched();

    // When the row is pressed
    guard.press(() => opened.push('Edit ingredient'))();

    // Then the press is passed on
    expect(opened).toEqual(['Edit ingredient']);
  });
});
