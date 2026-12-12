/**
 * Where a figure is rounded and formatted, and nowhere else: a lint rule (`figures/own-the-rounding`)
 * keeps `Math.round`, `toFixed` and the rest out of the screens and the components, so that one figure
 * has one rounding wherever it is shown (on #374 a field and the note beside it rounded the same
 * figure two ways, and 1.45 read 1.5 in one and 1.4 in the other).
 */

/** A figure to the nearest whole. */
export const whole = (figure: number) => Math.round(figure);

/** A figure to a whole, down where what is known is a lower bound: `at least 80 g`. */
export const wholeDown = (figure: number) => Math.floor(figure);

/** A figure to a whole, up where a target not yet met must never read as reached or as nothing to go. */
export const wholeUp = (figure: number) => Math.ceil(figure);

/** A figure to a tenth, as a scale or a label reads it, with its zero: `82.0`. */
export const oneDecimal = (figure: number) => figure.toFixed(1);

/** A rate to two places at most, with no trailing zero: `0.5`, `0.12`. */
const twoPlacesAtMost = (rate: number) => Number(rate.toFixed(2));

/** A figure's unit is joined to it by a no-break space, since Android can break the line at an ordinary one. */
const NBSP = String.fromCharCode(0xa0);

/** Calories whole, as text: `2503`. */
export const wholeKcal = (calories: number) => String(whole(calories));

/**
 * A figure as it is shown: whole, and joined to its unit by a no-break space, since Android can break
 * the line at an ordinary one and clip what follows.
 */
export const kcal = (calories: number) => `${whole(calories)}${NBSP}kcal`;

export const grams = (weight: number) => `${THOUSANDS.format(whole(weight))}${NBSP}g`;

/** A height in cm, as it was given. */
export const cm = (height: number) => `${height}${NBSP}cm`;

/** A weight to a tenth of a kilo, as a scale shows it: `82.0 kg`. */
export const kg = (weight: number) => `${oneDecimal(weight)}${NBSP}kg`;

/** A figure to the nearest tenth, as a number: 1.45 is 1.4, as in every note and field. */
export const toATenth = (figure: number) => Number(oneDecimal(figure));

/** Grams to a tenth, as a label's note gives them: `16.7 g`. */
export const gramsToATenth = (weight: number) => `${oneDecimal(weight)}${NBSP}g`;

/** A Goal's start and target: `90.0 → 86.0 kg`. */
export const kgFromTo = (start: number, target: number) => `${oneDecimal(start)} → ${kg(target)}`;

/** A screen reader's move between two calorie figures, whole: `from 132 to 141 calories`. */
export const spokenKcalFromTo = (before: number, after: number) =>
  `from ${wholeKcal(before)} to ${spokenKcal(after)}`;

/** A share of the way, 0 to 100, whole: `55%`. */
export const percent = (share: number) => `${whole(share)}%`;

/** The same, as a screen reader says it. */
export const spokenPercent = (share: number) => `${whole(share)} percent`;

/** A Goal's rate to two places at most, with no trailing zero: `0.5 kg a week`, `0.12 kg a week`. */
export const kgAWeek = (rate: number) => `${twoPlacesAtMost(rate)}${NBSP}kg a week`;

/** The same, as a screen reader says it. */
export const spokenKg = (weight: number) => `${oneDecimal(weight)} kilograms`;

/** A Goal's rate as a screen reader says it, to two places at most: `0.12 kilograms a week`. */
export const spokenKgAWeek = (rate: number) => `${twoPlacesAtMost(rate)} kilograms a week`;

/**
 * A day's calories in its tally, in History's totals with the budget they are of, and in what
 * you're eating's total and shares: the places calories have their thousands apart.
 */
export const talliedKcal = (calories: number) => `${THOUSANDS.format(whole(calories))}${NBSP}kcal`;

/** One for every figure: a formatter is slow to make, and a list shows hundreds. */
const THOUSANDS = new Intl.NumberFormat('en-US');

/** A figure as a screen reader says it, its unit a word. */
const spoken = (figure: number, unit: string) => {
  const rounded = whole(figure);
  return `${rounded} ${unit}${rounded === 1 ? '' : 's'}`;
};

export const spokenKcal = (calories: number) => spoken(calories, 'calorie');

export const spokenGrams = (weight: number) => spoken(weight, 'gram');

/** A height as it was given, unrounded, as `cm` shows it. */
export const spokenCm = (height: number) => `${height} centimetres`;
