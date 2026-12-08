import { isPortion } from './entry';
import { atGrams, caloriesPer100g, isFoodName, type Food, type Macros } from './food';
import type { Tag } from './tag';

/** A Food in a Recipe and the grams of it put in, weighed as it went in. */
export type Ingredient = { food: Food; grams: number };

/**
 * A kept Recipe: its name and its Ingredients, in the order they went in; once weighed, its Cooked
 * weight and the Food it is (CONTEXT.md, *Recipe*). Not weighed yet while it has no Cooked weight: never
 * weighed, or weighed and its grams changed since, when it keeps its Food and its last Cooked weight (#394).
 */
export type Recipe = {
  id: number;
  name: string;
  ingredients: Ingredient[];
  /** The Tags of the Food it is, once weighed: chosen again when it is weighed again (#394). */
  tags?: readonly Tag[];
} & (
  | { cookedGrams?: undefined; foodId?: undefined; lastCookedGrams?: undefined }
  | { cookedGrams?: undefined; foodId: number; lastCookedGrams: number }
  | { cookedGrams: number; foodId: number; lastCookedGrams?: undefined }
);

/** A Recipe once weighed: its Cooked weight in and the Food it is (CONTEXT.md, *Recipe*). */
export const isWeighed = (
  recipe: Recipe,
): recipe is Recipe & { cookedGrams: number; foodId: number } => recipe.cookedGrams !== undefined;

/** A Recipe weighed before, its grams changed since or not: edited, never made new (#394). */
export const weighedBefore = (recipe: Recipe): boolean => recipe.foodId !== undefined;

/**
 * The Food whose grams go into a Recipe: one offered, or one already in the Recipe though Retired since,
 * which is offered nowhere else (ADR 0018, #394).
 */
export const ingredientFood = (
  offered: readonly Food[],
  recipe: Recipe | undefined,
  id: number,
): Food | undefined =>
  offered.find((food) => food.id === id) ??
  recipe?.ingredients.find(({ food }) => food.id === id)?.food;

/**
 * Where a Recipe stands: new until weighed, weighed, or changed (its grams changed since it was weighed),
 * each ending step 1 its own way (#394).
 */
export const recipeStage = (recipe: Recipe): 'new' | 'weighed' | 'changed' =>
  isWeighed(recipe) ? 'weighed' : weighedBefore(recipe) ? 'changed' : 'new';

/** A Recipe its steps weigh, now or again: one with an Ingredient to spread, weighed or not (#394). */
export const canWeigh = (recipe: Recipe): boolean => recipe.ingredients.length > 0;

/** The Cooked weight it was last weighed at, its grams changed since or not; none if never weighed (#394). */
export const lastCookedWeight = (recipe: Recipe): number | undefined =>
  recipe.cookedGrams ?? recipe.lastCookedGrams;

/** A Recipe that can be weighed now: Not weighed yet, with an Ingredient to spread (#393). */
export const isWeighable = (recipe: Recipe): boolean => !isWeighed(recipe) && canWeigh(recipe);

/**
 * The Foods Recipes are once weighed, their grams changed since or not, which no Recipe holds as an
 * Ingredient (CONTEXT.md, *Ingredient*).
 */
export const weighedFoodIds = (recipes: readonly Recipe[]): ReadonlySet<number> =>
  new Set(recipes.filter(weighedBefore).map(({ foodId }) => foodId!));

/** What a Recipe's Ingredients weigh and give raw. */
export type RawTotal = { grams: number; calories: number };

/** A Recipe is kept as soon as it has a name and one Ingredient (CONTEXT.md, *Recipe*). */
export function isKept(name: string, ingredients: readonly Ingredient[]): boolean {
  return isFoodName(name) && ingredients.length > 0;
}

/** Grams, as a Weighed Entry's, are more than 0. */
export function ingredient(food: Food, grams: number): Ingredient {
  if (!isPortion(grams)) throw new Error('grams must be more than 0');
  return { food, grams };
}

/** A Food already in the Recipe stays one line, where it was, at the grams last given. */
export function withIngredient(
  ingredients: readonly Ingredient[],
  added: Ingredient,
): Ingredient[] {
  const held = ingredients.some(({ food }) => food.id === added.food.id);
  return held
    ? ingredients.map((line) => (line.food.id === added.food.id ? added : line))
    : [...ingredients, added];
}

/**
 * Unrounded: a weighed Recipe's Macros per 100 g, its Ingredients' grams of each spread over its
 * Cooked weight. Fibre and alcohol are what the Ingredients state, summed, and Not stated only where
 * none states any, so its Calories are always its Ingredients' (CONTEXT.md, *Recipe*).
 */
export function weighedMacros(ingredients: readonly Ingredient[], cookedGrams: number): Macros {
  // A Cooked weight, as an Ingredient's grams, is more than 0 (CONTEXT.md, *Ingredient*).
  if (!isPortion(cookedGrams)) throw new Error('a Cooked weight must be more than 0');
  // A Recipe left with no Ingredient has nothing to spread: never figures of 0 g (#393).
  if (ingredients.length === 0) throw new Error('a Recipe is weighed with an Ingredient');
  // The grams of a figure the Ingredients hold, spread over the Cooked weight as per 100 g.
  const over = (held: readonly number[]) =>
    (held.reduce((sum, grams) => sum + grams, 0) * 100) / cookedGrams;
  // The three always stated: every Ingredient holds them.
  const total = (of: (macros: Macros) => number) =>
    over(ingredients.map(({ food, grams }) => atGrams(of(food.macros), grams)));
  // Fibre and alcohol: what the Ingredients that state them hold, Not stated where none does.
  const spread = (of: (macros: Macros) => number | undefined) => {
    const held = ingredients.flatMap(({ food, grams }) => {
      const per100g = of(food.macros);
      return per100g === undefined ? [] : [atGrams(per100g, grams)];
    });
    return held.length === 0 ? undefined : over(held);
  };
  return {
    protein: total(({ protein }) => protein),
    carbohydrate: total(({ carbohydrate }) => carbohydrate),
    fat: total(({ fat }) => fat),
    fibre: spread(({ fibre }) => fibre),
    alcohol: spread(({ alcohol }) => alcohol),
  };
}

/** Unrounded: the grams of the Food at its calories per 100 g. */
export function ingredientCalories({ food, grams }: Ingredient): number {
  return atGrams(caloriesPer100g(food.macros), grams);
}

/** Each Macro the same in both, a Not stated one included. */
const sameMacros = (a: Macros, b: Macros) =>
  (['protein', 'carbohydrate', 'fat', 'fibre', 'alcohol'] as const).every((m) => a[m] === b[m]);

/** A Recipe a Food's correction works out again: its kcal per 100 g before and after, once weighed. */
export type RecipeMove = { id: number; name: string; before?: number; after?: number };

/**
 * The Recipes holding `food` that its correction to `macros` works out again (#395): each weighed one
 * with its kcal per 100 g before and after, those that move most first by the whole kcal shown; then
 * each Not weighed yet, which has no figures till it is weighed.
 */
export function recipeMoves(recipes: readonly Recipe[], food: Food, macros: Macros): RecipeMove[] {
  // Macros as the Food has them move nothing, however they were typed.
  if (sameMacros(macros, food.macros)) return [];
  const holding = recipes.filter(({ ingredients }) =>
    ingredients.some((line) => line.food.id === food.id),
  );
  const corrected = { ...food, macros };
  const per100g = (ingredients: readonly Ingredient[], cooked: number) =>
    caloriesPer100g(weighedMacros(ingredients, cooked));
  const moves = holding.filter(isWeighed).map(({ id, name, ingredients, cookedGrams }) => ({
    id,
    name,
    before: per100g(ingredients, cookedGrams),
    after: per100g(
      ingredients.map((line) => (line.food.id === food.id ? { ...line, food: corrected } : line)),
      cookedGrams,
    ),
  }));
  // Most first, by the whole kcal shown, as Edit food lists them.
  const moved = ({ before, after }: { before: number; after: number }) =>
    Math.abs(Math.round(after) - Math.round(before));
  return [
    ...moves.sort((a, b) => moved(b) - moved(a)),
    ...holding.filter((recipe) => !isWeighed(recipe)).map(({ id, name }) => ({ id, name })),
  ];
}

/** Unrounded: each Ingredient's calories are its grams of its Food's per 100 g. */
export function rawTotal(ingredients: readonly Ingredient[]): RawTotal {
  return {
    grams: ingredients.reduce((sum, { grams }) => sum + grams, 0),
    calories: ingredients.reduce((sum, line) => sum + ingredientCalories(line), 0),
  };
}
