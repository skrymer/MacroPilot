import { foodOf, type CommonFood } from '@/domain/commonFood';
import { inNameOrder, isFoodName, type Food } from '@/domain/food';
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

/** Each Ingredient with its Food as it is now, as the tables join it; a Retired one as it was. */
const current = (ingredients: readonly Ingredient[], kept: readonly Food[]): Ingredient[] =>
  ingredients.map(({ food, grams }) => ({
    food: kept.find(({ id }) => id === food.id) ?? food,
    grams,
  }));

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

  constructor(private readonly foods: InMemoryFoodStore) {
    foods.whenCorrected((id) => this.rework(id));
  }

  /** Each weighed Recipe holding the Food worked out again, as the table's store works it out (#395). */
  private rework(foodId: number) {
    const kept = this.foods.kept();
    for (const recipe of this.recipes.filter(isWeighed)) {
      if (!recipe.ingredients.some(({ food }) => food.id === foodId)) continue;
      const ingredients = current(recipe.ingredients, kept);
      this.foods.rewrite(recipe.foodId, weighedMacros(ingredients, recipe.cookedGrams));
    }
  }

  /** The Ingredient of a kept Food, judged as the domain judges it. */
  private ingredientOf(foodId: number, grams: number): Ingredient {
    const food = this.foods.kept().find(({ id }) => id === foodId);
    // A Retired Food, or one not there, is refused, as the table's store refuses it.
    if (!food) throw new Error('The food is not kept');
    if (weighedFoodIds(this.recipes).has(foodId)) throw new Error('A recipe is not an ingredient');
    return ingredient(food, grams);
  }

  /**
   * The Food's id, or the id of the Food a Common food is made, once its grams are judged: as the
   * table's store, which keeps neither the Food nor the Ingredient when either is refused.
   */
  private async foodIdOf(of: number | CommonFood, grams: number): Promise<number> {
    if (typeof of === 'number') return of;
    ingredient({ ...foodOf(of), id: 0 }, grams);
    return (await this.foods.madeFrom(of)).id;
  }

  async keep(name: string, of: number | CommonFood, grams: number): Promise<number> {
    if (this.unwritable) throw new Error('The recipes cannot be written');
    // Refused before a Common food is made a Food, as the table's store keeps neither.
    if (!isFoodName(name)) throw new Error('A recipe needs a name');
    const foodId = typeof of === 'number' ? of : (await this.foods.madeFrom(of)).id;
    const first = this.ingredientOf(foodId, grams);
    // A Recipe is kept with a name and one Ingredient, as the domain judges it.
    if (!isKept(name, [first])) throw new Error('A recipe needs a name');
    const id = ++this.lastId;
    this.recipes.push({ id, name, ingredients: [first] });
    return id;
  }

  async addIngredient(recipeId: number, of: number | CommonFood, grams: number): Promise<void> {
    if (this.unwritable) throw new Error('The recipes cannot be written');
    const foodId = await this.foodIdOf(of, grams);
    const recipe = this.recipes.find(({ id }) => id === recipeId)!;
    const line = recipe.ingredients.find(({ food }) => food.id === foodId);
    const had = line?.grams;
    // A Food already in it takes its new grams though Retired since, as the table's store takes them.
    const added = line ? ingredient(line.food, grams) : this.ingredientOf(foodId, grams);
    recipe.ingredients = withIngredient(recipe.ingredients, added);
    // As the table's store judges it: the grams it had again change nothing.
    if (had !== grams) this.unweigh(recipe);
  }

  /** A weighed Recipe whose grams change is Not weighed yet, as the table's store makes it (#394). */
  private unweigh(recipe: Recipe) {
    if (!isWeighed(recipe)) return;
    const { id, name, ingredients, foodId, cookedGrams } = recipe;
    this.recipes[this.recipes.indexOf(recipe)] = {
      id,
      name,
      ingredients,
      foodId,
      lastCookedGrams: cookedGrams,
    };
    this.foods.offer(foodId, false);
  }

  async removeIngredient(recipeId: number, foodId: number): Promise<void> {
    if (this.unwritable) throw new Error('The recipes cannot be written');
    const recipe = this.recipes.find(({ id }) => id === recipeId)!;
    recipe.ingredients = recipe.ingredients.filter(({ food }) => food.id !== foodId);
    this.unweigh(recipe);
  }

  async delete(recipeId: number): Promise<void> {
    if (this.unwritable) throw new Error('The recipes cannot be written');
    const { foodId } = this.recipes.find(({ id }) => id === recipeId)!;
    // The Food it was weighed as before is Retired, as the table's store retires it (#456).
    if (foodId !== undefined) await this.foods.delete(foodId);
    this.recipes = this.recipes.filter(({ id }) => id !== recipeId);
  }

  async rename(recipeId: number, name: string): Promise<void> {
    if (this.unwritable) throw new Error('The recipes cannot be written');
    if (!isFoodName(name)) throw new Error('A recipe needs a name');
    const recipe = this.recipes.find(({ id }) => id === recipeId)!;
    recipe.name = name;
    // Weighed, its Food is renamed with it, as the table's store renames it (#394).
    const food = this.foods.kept().find(({ id }) => id === recipe.foodId);
    if (food) await this.foods.update(food.id, { name, macros: food.macros });
  }

  async weigh(recipeId: number, cookedGrams: number, tagNames: readonly string[]): Promise<void> {
    const at = this.recipes.findIndex(({ id }) => id === recipeId);
    const recipe = this.recipes[at];
    // As the table's store refuses them.
    if (!recipe) throw new Error('The recipe is not there');
    // Each Ingredient's Food as it is now, as the table's store joins it.
    const macros = weighedMacros(current(recipe.ingredients, this.foods.kept()), cookedGrams);
    const food = { name: recipe.name, macros };
    // Weighed again, its one Food is rewritten, as the table's store rewrites it (#394).
    let { foodId } = recipe;
    if (foodId === undefined) foodId = await this.foods.add(food, tagNames);
    else await this.foods.update(foodId, food, tagNames);
    this.foods.offer(foodId, true);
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
      this.recipes.flatMap((recipe) => {
        const made = foods.find(({ id }) => id === recipe.foodId);
        // A Recipe whose Food was deleted is gone with it, as the table's store leaves it out (#395).
        if (recipe.foodId !== undefined && !made) return [];
        // The Tags of the Food it is, offered or not, as the table's store reads them (#394).
        return [{ ...recipe, tags: made?.tags, ingredients: current(recipe.ingredients, foods) }];
      }),
    );
  }
}
