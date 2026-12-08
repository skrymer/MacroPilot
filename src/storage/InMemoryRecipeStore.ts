import { ingredient, withIngredient, type Ingredient, type Recipe } from '@/domain/recipe';

import type { InMemoryFoodStore } from './InMemoryFoodStore';
import type { RecipeStore } from './RecipeStore';

/** For tests: a `RecipeStore` that forgets, over the Foods its Ingredients are of. */
export class InMemoryRecipeStore implements RecipeStore {
  unwritable = false;
  private recipes: { id: number; name: string; ingredients: Ingredient[] }[] = [];
  private lastId = 0;

  constructor(private readonly foods: InMemoryFoodStore) {}

  /** The Ingredient of a kept Food, judged as the domain judges it. */
  private ingredientOf(foodId: number, grams: number): Ingredient {
    const food = this.foods.kept().find(({ id }) => id === foodId);
    // A Retired Food, or one not there, is refused, as the table's store refuses it.
    if (!food) throw new Error('The food is not kept');
    return ingredient(food, grams);
  }

  async keep(name: string, foodId: number, grams: number): Promise<number> {
    if (this.unwritable) throw new Error('The recipes cannot be written');
    const id = ++this.lastId;
    this.recipes.push({ id, name, ingredients: [this.ingredientOf(foodId, grams)] });
    return id;
  }

  async addIngredient(recipeId: number, foodId: number, grams: number): Promise<void> {
    if (this.unwritable) throw new Error('The recipes cannot be written');
    const recipe = this.recipes.find(({ id }) => id === recipeId)!;
    recipe.ingredients = withIngredient(recipe.ingredients, this.ingredientOf(foodId, grams));
  }

  async list(): Promise<Recipe[]> {
    // Each Food as it is now, as the tables join it.
    const foods = this.foods.kept();
    return this.recipes.map(({ id, name, ingredients }) => ({
      id,
      name,
      ingredients: ingredients.map(({ food, grams }) => ({
        food: foods.find(({ id: kept }) => kept === food.id) ?? food,
        grams,
      })),
    }));
  }
}
