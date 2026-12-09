/** A row's press, held back once a swipe has started on the same touch. */
export function pressGuard() {
  let dragged = false;
  return {
    touched: () => {},
    swiped: () => {
      dragged = true;
    },
    press: (onPress: () => void) => () => {
      if (!dragged) onPress();
    },
  };
}
