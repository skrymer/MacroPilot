// What Jest cannot load, made loadable (ADR 0001: not a boundary, and no test asserts through it).
// Keyboard controller's native module, which measures the keyboard and a view's place on the screen,
// is absent; it ships this for Jest. The keyboard itself is driven on the emulator (ADR 0011).
jest.mock('react-native-keyboard-controller', () =>
  jest.requireActual('react-native-keyboard-controller/jest'),
);
