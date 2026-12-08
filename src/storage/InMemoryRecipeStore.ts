import { inNameOrder, isFoodName } from '@/domain/food';
import {
  ingredient,
  isKept,
  weighedMacros,
  withIngredient,
  type Ingredient,
  type Recipe,
} from '@/domain/recipe';

import type { InMemoryFoodStore } from './InMemoryFoodStore';
import type { RecipeStore } from './RecipeStore';

/** For tests: a `RecipeStore` that forgets, over the Foods its Ingredients are of. */
export class InMemoryRecipeStore implements RecipeStore {
  unwritable = false;
  unreadable = false;
  private recipes: {
    id: number;
    name: string;
    ingredients: Ingredient[];
    cookedGrams?: number;
    foodId?: number;
  }[] = [];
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

  async rename(recipeId: number, name: string): Promise<void> {
    if (this.unwritable) throw new Error('The recipes cannot be written');
    if (!isFoodName(name)) throw new Error('A recipe needs a name');
    this.recipes.find(({ id }) => id === recipeId)!.name = name;
  }

  async weigh(recipeId: number, cookedGrams: number, tagNames: readonly string[]): Promise<void> {
    const recipe = this.recipes.find(({ id }) => id === recipeId)!;
    const macros = weighedMacros(recipe.ingredients, cookedGrams);
    await this.foods.add({ name: recipe.name, macros }, tagNames);
    // The Food just kept is the newest, as the table's store links its last row.
    recipe.foodId = Math.max(...this.foods.kept().map(({ id }) => id));
    recipe.cookedGrams = cookedGrams;
  }

  async list(): Promise<Recipe[]> {
    if (this.unreadable) throw new Error('The recipes cannot be read');
    // Each Food as it is now, as the tables join it.
    const foods = this.foods.kept();
    return inNameOrder(
      this.recipes.map(({ id, name, ingredients, cookedGrams, foodId }) => ({
        id,
        name,
        ingredients: ingredients.map(({ food, grams }) => ({
          food: foods.find(({ id: kept }) => kept === food.id) ?? food,
          grams,
        })),
        cookedGrams,
        foodId,
      })),
    );
  }
}
