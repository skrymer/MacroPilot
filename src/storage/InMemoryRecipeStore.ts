import type { Recipe } from '@/domain/recipe';

import type { InMemoryFoodStore } from './InMemoryFoodStore';
import type { RecipeStore } from './RecipeStore';

type Line = { foodId: number; grams: number };

/** For tests: a `RecipeStore` that forgets, over the Foods its Ingredients are of. */
export class InMemoryRecipeStore implements RecipeStore {
  unwritable = false;
  private recipes: { id: number; name: string; lines: Line[] }[] = [];
  private lastId = 0;

  constructor(private readonly foods: InMemoryFoodStore) {}

  async keep(name: string, foodId: number, grams: number): Promise<number> {
    if (this.unwritable) throw new Error('The recipes cannot be written');
    const id = ++this.lastId;
    this.recipes.push({ id, name, lines: [{ foodId, grams }] });
    return id;
  }

  async addIngredient(recipeId: number, foodId: number, grams: number): Promise<void> {
    if (this.unwritable) throw new Error('The recipes cannot be written');
    const recipe = this.recipes.find(({ id }) => id === recipeId)!;
    const held = recipe.lines.find((line) => line.foodId === foodId);
    if (held) held.grams = grams;
    else recipe.lines.push({ foodId, grams });
  }

  async list(): Promise<Recipe[]> {
    const foods = this.foods.kept();
    return this.recipes.map(({ id, name, lines }) => ({
      id,
      name,
      ingredients: lines.map(({ foodId, grams }) => ({
        food: foods.find(({ id: kept }) => kept === foodId)!,
        grams,
      })),
    }));
  }
}
