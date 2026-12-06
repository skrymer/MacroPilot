/**
 * A figure as it is shown: whole, and joined to its unit by a no-break space, since Android can break
 * the line at an ordinary one and clip what follows.
 */
export const kcal = (calories: number) => `${wholeKcal(calories)}\u00a0kcal`;

/**
 * Where a figure is rounded and formatted, and nowhere else (a lint rule holds it: on #374 a field and
 * a note rounded the same figure two ways). Calories whole, as text: `2503`.
 */
export const wholeKcal = (calories: number) => String(Math.round(calories));

/** A share of the way, 0 to 100, whole, as the number an accessibility value takes. */
export const wholePercent = (share: number) => Math.round(share);

/** A figure to a tenth, as a scale or a label reads it, with its zero: `82.0`. */
export const oneDecimal = (figure: number) => figure.toFixed(1);

export const grams = (weight: number) => `${THOUSANDS.format(Math.round(weight))}\u00a0g`;

/** A height in cm, as it was given. */
export const cm = (height: number) => `${height}${String.fromCharCode(0xa0)}cm`;

/** A weight to a tenth of a kilo, as a scale shows it: `82.0 kg`. */
export const kg = (weight: number) => `${oneDecimal(weight)}${String.fromCharCode(0xa0)}kg`;

/**
 * A figure to the nearest tenth, as both a field and a note give it, so that they agree: 1.45 is 1.4
 * in each, where `Math.round(x * 10) / 10` would give the field 1.5.
 */
export const toATenth = (figure: number) => Number(figure.toFixed(1));

/** Grams to a tenth, as a label's note gives them: `16.7 g`. */
export const gramsToATenth = (weight: number) =>
  `${toATenth(weight).toFixed(1)}${String.fromCharCode(0xa0)}g`;

/** A Goal's start and target: `90.0 → 86.0 kg`. */
export const kgFromTo = (start: number, target: number) => `${oneDecimal(start)} → ${kg(target)}`;

/** A share of the way, 0 to 100, whole: `55%`. */
export const percent = (share: number) => `${wholePercent(share)}%`;

/** The same, as a screen reader says it. */
export const spokenPercent = (share: number) => `${wholePercent(share)} percent`;

/** A Goal's rate to two places at most, with no trailing zero: `0.5 kg a week`, `0.12 kg a week`. */
export const kgAWeek = (rate: number) =>
  `${Number(rate.toFixed(2))}${String.fromCharCode(0xa0)}kg a week`;

/** The same, as a screen reader says it. */
export const spokenKg = (weight: number) => `${oneDecimal(weight)} kilograms`;

/** A Goal's rate as a screen reader says it, to two places at most: `0.12 kilograms a week`. */
export const spokenKgAWeek = (rate: number) => `${Number(rate.toFixed(2))} kilograms a week`;

/** A day's calories in its tally, the one place they have their thousands apart. */
export const talliedKcal = (calories: number) =>
  `${THOUSANDS.format(Math.round(calories))}\u00a0kcal`;

/** One for every figure: a formatter is slow to make, and a list shows hundreds. */
const THOUSANDS = new Intl.NumberFormat('en-US');

/** A figure as a screen reader says it, its unit a word. */
const spoken = (figure: number, unit: string) =>
  `${Math.round(figure)} ${unit}${Math.round(figure) === 1 ? '' : 's'}`;

export const spokenKcal = (calories: number) => spoken(calories, 'calorie');

export const spokenGrams = (weight: number) => spoken(weight, 'gram');

/** A height as it was given, unrounded, as `cm` shows it. */
export const spokenCm = (height: number) => `${height} centimetres`;
