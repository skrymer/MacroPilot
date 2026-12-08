import { inNameOrder, isFoodName } from '@/domain/food';
import {
  ingredient,
  isKept,
  isWeighed,
  weighedFoodIds,
  weighedMacros,
  withIngredient,
  type Ingredient,
  type Recipe,
} from '@/domain/recipe';

import { held } from './held';
import type { InMemoryFoodStore } from './InMemoryFoodStore';
import type { RecipeStore } from './RecipeStore';

/** For tests: a `RecipeStore` that forgets, over the Foods its Ingredients are of. */
export class InMemoryRecipeStore implements RecipeStore {
  unwritable = false;
  unreadable = false;
  private recipes: Recipe[] = [];
  private lastId = 0;
  private readable: Promise<void> = Promise.resolve();

  // jscpd:ignore-start: every fake holds its reads so, and a test double shares no base with another.
  /** The next read waits until what this gives back is called, and then says what it would have. */
  holdNextRead(): () => void {
    const { until, release } = held();
    this.readable = until;
    return release;
  }
  // jscpd:ignore-end

  constructor(private readonly foods: InMemoryFoodStore) {}

  /** The Ingredient of a kept Food, judged as the domain judges it. */
  private ingredientOf(foodId: number, grams: number): Ingredient {
    const food = this.foods.kept().find(({ id }) => id === foodId);
    // A Retired Food, or one not there, is refused, as the table's store refuses it.
    if (!food) throw new Error('The food is not kept');
    if (weighedFoodIds(this.recipes).has(foodId)) throw new Error('A recipe is not an ingredient');
    return ingredient(food, grams);
  }

  async keep(name: string, foodId: number, grams: number): Promise<number> {
    if (this.unwritable) throw new Error('The recipes cannot be written');
    const first = this.ingredientOf(foodId, grams);
    // A Recipe is kept with a name and one Ingredient, as the domain judges it.
    if (!isKept(name, [first])) throw new Error('A recipe needs a name');
    const id = ++this.lastId;
    this.recipes.push({ id, name, ingredients: [first] });
    return id;
  }

  async addIngredient(recipeId: number, foodId: number, grams: number): Promise<void> {
    if (this.unwritable) throw new Error('The recipes cannot be written');
    const recipe = this.recipes.find(({ id }) => id === recipeId)!;
    recipe.ingredients = withIngredient(recipe.ingredients, this.ingredientOf(foodId, grams));
  }

  async removeIngredient(recipeId: number, foodId: number): Promise<void> {
    if (this.unwritable) throw new Error('The recipes cannot be written');
    const recipe = this.recipes.find(({ id }) => id === recipeId)!;
    recipe.ingredients = recipe.ingredients.filter(({ food }) => food.id !== foodId);
  }

  async rename(recipeId: number, name: string): Promise<void> {
    if (this.unwritable) throw new Error('The recipes cannot be written');
    if (!isFoodName(name)) throw new Error('A recipe needs a name');
    this.recipes.find(({ id }) => id === recipeId)!.name = name;
  }

  async weigh(recipeId: number, cookedGrams: number, tagNames: readonly string[]): Promise<void> {
    const at = this.recipes.findIndex(({ id }) => id === recipeId);
    const recipe = this.recipes[at];
    // As the table's store refuses them.
    if (!recipe) throw new Error('The recipe is not there');
    if (isWeighed(recipe)) throw new Error('The recipe is weighed already');
    const macros = weighedMacros(recipe.ingredients, cookedGrams);
    const foodId = await this.foods.add({ name: recipe.name, macros }, tagNames);
    const { id, name, ingredients } = recipe;
    this.recipes[at] = { id, name, ingredients, cookedGrams, foodId };
  }

  async list(): Promise<Recipe[]> {
    const { readable } = this;
    this.readable = Promise.resolve();
    await readable;
    if (this.unreadable) throw new Error('The recipes cannot be read');
    // Each Food as it is now, as the tables join it.
    const foods = this.foods.kept();
    return inNameOrder(
      this.recipes.map((recipe) => ({
        ...recipe,
        ingredients: recipe.ingredients.map(({ food, grams }) => ({
          food: foods.find(({ id: kept }) => kept === food.id) ?? food,
          grams,
        })),
      })),
    );
  }
}
