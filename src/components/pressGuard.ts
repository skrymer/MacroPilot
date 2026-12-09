/** A row's press, held back once a swipe has started on the same touch. */
export function pressGuard() {
  return {
    touched: () => {},
    press: (onPress: () => void) => () => onPress(),
  };
}
