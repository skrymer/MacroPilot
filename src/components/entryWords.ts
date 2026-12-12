import type { Totals } from '@/domain/dailyLog';
import { isEstimated, type Entry } from '@/domain/entry';
import type { Share } from '@/domain/intakeBreakdown';
import { againstBudget, againstFloor } from '@/domain/verdict';

import {
  grams,
  kcal,
  spokenGrams,
  spokenKcal,
  spokenPercent,
  talliedKcal,
  wholeDown,
  wholeUp,
} from './figures';
import { shortOfFloor } from './proteinWords';

const protein = (stated?: number) =>
  stated === undefined ? 'protein not stated' : `${grams(stated)} protein`;

const spokenProtein = (stated?: number) =>
  stated === undefined ? 'protein not stated' : `${spokenGrams(stated)} of protein`;

/** An estimate's says that it is one, and is set as one (DESIGN.md, *Figures*). */
const calorieWords = (calories: number, estimated: boolean, show = kcal) => ({
  shown: `${estimated ? 'about ' : ''}${show(calories)}`,
  spoken: `${estimated ? 'about ' : ''}${spokenKcal(calories)}`,
  kind: (estimated ? 'estimated' : 'weighed') as 'weighed' | 'estimated',
});

/** What some entries left out is not known, so a day's protein is at least what was stated. */
const atLeastOf = (proteinStated: Totals['proteinStated']) =>
  proteinStated === 'some' ? 'at least ' : '';

/** A day's totals as its card shows them, and as a screen reader says them. */
export function totalsWords({ calories, protein: stated, proteinStated, estimated }: Totals) {
  const atLeast = atLeastOf(proteinStated);
  const { shown, kind } = calorieWords(calories, estimated);
  // The kinds of figure in DESIGN.md, *Figures*.
  const proteinKind: 'weighed' | 'notStated' = stated === undefined ? 'notStated' : 'weighed';
  return {
    caloriesKind: kind,
    proteinKind,
    calories: shown,
    protein: `${atLeast}${protein(stated)}`,
    spoken: `${estimated ? 'About ' : ''}${spokenKcal(calories)}, ${atLeast}${spokenProtein(stated)}`,
  };
}

/**
 * How many entries a day has and what they come to, as it is headed and as a screen reader says it. The
 * calories stand apart, to be set as a total is, by the surest kind in them.
 */
export function tallyWords(count: number, { calories, estimated }: Totals) {
  const entries = `${count} ${count === 1 ? 'entry' : 'entries'}`;
  const { shown, spoken, kind } = calorieWords(calories, estimated, talliedKcal);
  return { count: entries, calories: shown, caloriesKind: kind, spoken: `${entries}, ${spoken}` };
}

/**
 * Calories of a budget: within it, to the nearest kcal; past it, the calories up and the budget down,
 * so they never read as within it.
 */
function kcalOfBudget(calories: number, budgetKcal: number, show: (figure: number) => string) {
  const over = againstBudget(calories, budgetKcal).over;
  return `${show(over ? wholeUp(calories) : calories)} of ${talliedKcal(over ? wholeDown(budgetKcal) : budgetKcal)}`;
}

/**
 * A day's calories, tallied, of the budget that held it; before the first review, alone. *About*
 * when they are estimates alone.
 */
export function heldCaloriesWords(calories: number, estimated: boolean, budgetKcal?: number) {
  const show = (figure: number) => calorieWords(figure, estimated, talliedKcal).shown;
  return budgetKcal === undefined ? show(calories) : kcalOfBudget(calories, budgetKcal, show);
}

/**
 * A day's totals in a line, of the budget and floor of the review that held it; before the first,
 * the totals alone. Protein not stated has no floor to be of.
 */
export function heldTotalsWords(
  totals: Totals,
  held?: { budgetKcal: number; proteinFloorG: number },
) {
  const { protein: stated } = totalsWords(totals);
  const ofBudget = heldCaloriesWords(totals.calories, totals.estimated, held?.budgetKcal);
  if (!held || totals.protein === undefined) return `${ofBudget} · ${stated}`;
  // A floor met reads to the nearest gram, as Today's totals do; one not yet met, as Today's ring.
  const { known, floor } =
    againstFloor(totals, held.proteinFloorG).standing === 'met'
      ? { known: totals.protein, floor: held.proteinFloorG }
      : shortOfFloor(totals.protein, held.proteinFloorG);
  return `${ofBudget} · ${atLeastOf(totals.proteinStated)}${protein(known)} of ${grams(floor)}`;
}

/** An entry's figures in a line: an estimate's without the protein it does not state. */
export function entryFigures(entry: Entry) {
  const estimated = isEstimated(entry);
  const { shown, spoken } = calorieWords(entry.calories, estimated);
  const stated = entry.protein !== undefined;
  return {
    shown: [
      ...(estimated ? [] : [grams(entry.grams)]),
      shown,
      ...(stated ? [protein(entry.protein)] : []),
    ].join(', '),
    spoken: [
      ...(estimated ? [] : [spokenGrams(entry.grams)]),
      spoken,
      ...(stated ? [spokenProtein(entry.protein)] : []),
    ].join(', '),
  };
}

/** A share of what was eaten as its row shows it, and as a screen reader says it under the name it is shown by. */
export function shareWords(
  name: string,
  { calories, protein: stated, estimated, percent: of }: Share,
) {
  const said = stated !== undefined;
  const estimate = estimated ? ['estimate'] : [];
  return {
    shown: [talliedKcal(calories), ...(said ? [protein(stated)] : []), ...estimate].join(' · '),
    spoken: [
      name,
      ...(of === undefined ? [] : [spokenPercent(of)]),
      spokenKcal(calories),
      ...(said ? [spokenProtein(stated)] : []),
      ...estimate,
    ].join(', '),
  };
}

/** An entry as a row shows it, and as a screen reader says it under the name it is shown by. */
export function entryWords(name: string, entry: Entry) {
  const estimated = isEstimated(entry);
  const { shown, spoken } = calorieWords(entry.calories, estimated);
  const [how, spokenHow] = estimated
    ? ['Estimate', 'estimate']
    : [grams(entry.grams), spokenGrams(entry.grams)];
  return {
    estimated,
    detail: `${how}, ${protein(entry.protein)}`,
    figure: shown,
    spoken: `${name}, ${spokenHow}, ${spoken}, ${spokenProtein(entry.protein)}`,
  };
}
