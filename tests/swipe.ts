import { act, fireEvent } from '@testing-library/react-native';

type Fiber = { memoizedProps?: Record<string, unknown> | null; return: Fiber | null };

/**
 * A finger put on a row that then starts to drag it sideways, as gesture handler's pan tells the
 * swipeable around the row. Jest cannot run the pan, and gesture handler's Jest mock draws its detectors
 * as views RNTL takes for touch responders that refuse, so `fireEvent` never reaches the swipeable's
 * handler above them: this finds the nearest one above the row and calls it, as the native pan does.
 * Not a stub (ADR 0001): the swipeable and its row are the real ones.
 */
export async function startSwipe(row: Parameters<typeof fireEvent>[0]) {
  await fireEvent(row, 'touchStart');
  let fiber = (row as unknown as { unstable_fiber: Fiber | null }).unstable_fiber;
  while (fiber && typeof fiber.memoizedProps?.onSwipeableOpenStartDrag !== 'function') {
    fiber = fiber.return;
  }
  const dragStarted = fiber?.memoizedProps?.onSwipeableOpenStartDrag as
    ((direction: 'left' | 'right') => void) | undefined;
  if (!dragStarted) throw new Error('startSwipe: no swipeable above this row');
  await act(() => dragStarted('left'));
}
