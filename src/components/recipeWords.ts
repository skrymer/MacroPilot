/** How many Ingredients a Recipe has, in words. */
export const ingredientCount = (count: number) =>
  `${count} ${count === 1 ? 'ingredient' : 'ingredients'}`;

/** A Recipe Not weighed yet on Foods: its line under the name, and the same as a screen reader says it. */
export function recipeWords(name: string, ingredients: number) {
  const count = ingredientCount(ingredients);
  return {
    detail: `Recipe · ${count} · Not weighed yet`,
    spoken: `${name}, Recipe, ${count}, Not weighed yet`,
  };
}
