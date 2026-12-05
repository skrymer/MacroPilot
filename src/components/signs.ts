import type { AndroidSymbol, SFSymbol } from 'expo-symbols';

/** A sign as each platform names it: an SF Symbol and a Material Symbol. */
export type Sign = { ios: SFSymbol; android: AndroidSymbol };

/**
 * The two signs that go with a hue, so it is never alone (DESIGN.md, *Asking and telling*): red with
 * the warning is *needs you*, green with the tick is *done*, the same everywhere they appear.
 */
export const FAULT_SIGN: Sign = { ios: 'exclamationmark.triangle.fill', android: 'warning' };
export const VALID_SIGN: Sign = { ios: 'checkmark.circle.fill', android: 'check_circle' };

/** A Tag chip that is on, and a barcode the scanner page has read. */
export const CHOSEN_SIGN: Sign = { ios: 'checkmark', android: 'check' };

/** The scanner page's torch, off and on. */
export const TORCH_OFF: Sign = { ios: 'flashlight.off.fill', android: 'flashlight_off' };
export const TORCH_ON: Sign = { ios: 'flashlight.on.fill', android: 'flashlight_on' };

/** A field that narrows a list, and the way to empty it. */
export const SEARCH_SIGN: Sign = { ios: 'magnifyingglass', android: 'search' };
export const CLEAR_SIGN: Sign = { ios: 'xmark.circle.fill', android: 'cancel' };
