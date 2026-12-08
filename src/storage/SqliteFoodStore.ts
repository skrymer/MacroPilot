import { inNameOrder, newFood, type Food, type NewFood } from '@/domain/food';
import { weighedMacros } from '@/domain/recipe';
import { foldedTagName, inTagOrder, tagName, type Tag } from '@/domain/tag';

import type { FoodStore } from './FoodStore';
import { withSchema } from './schema';
import { inTransaction, type SqlDatabase, type SqlStatements } from './SqlDatabase';

/** A row of `foods`, as it is read. */
export type Row = {
  id: number;
  name: string;
  protein: number;
  carbohydrate: number;
  fat: number;
  fibre: number | null;
  alcohol: number | null;
  barcode: string | null;
};

/** The Food a row is, a figure not stated left undefined; its Tags are the caller's to give. */
export function foodOfRow({
  id,
  name,
  protein,
  carbohydrate,
  fat,
  fibre,
  alcohol,
  barcode,
}: Row): Food {
  return {
    id,
    name,
    macros: {
      protein,
      carbohydrate,
      fat,
      fibre: fibre ?? undefined,
      alcohol: alcohol ?? undefined,
    },
    barcode: barcode ?? undefined,
  };
}

/** Makes each named Tag that is not one yet, and links the food to each: a name in any case is that Tag. */
export async function linkTags(tx: SqlStatements, foodId: number, names: readonly string[]) {
  for (const tag of names) {
    await tx.runAsync('INSERT OR IGNORE INTO tags (name, folded) VALUES (?, ?)', [
      tag,
      foldedTagName(tag),
    ]);
    await tx.runAsync(
      'INSERT OR IGNORE INTO food_tags (food_id, tag_id) SELECT ?, id FROM tags WHERE folded = ?',
      [foodId, foldedTagName(tag)],
    );
  }
}

/**
 * Keeps a food, already judged by the domain (`newFood`), with its Tags, inside the caller's
 * transaction: Add food's and a weighed Recipe's (#392). Gives back its id.
 */
export async function insertFood(
  tx: SqlStatements,
  food: NewFood,
  tagNames: readonly string[],
): Promise<number> {
  const { name, macros } = food;
  const names = tagNames.map(tagName);
  await tx.runAsync(
    'INSERT INTO foods (name, protein, carbohydrate, fat, fibre, alcohol, barcode) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [
      name,
      macros.protein,
      macros.carbohydrate,
      macros.fat,
      macros.fibre ?? null,
      macros.alcohol ?? null,
      food.barcode ?? null,
    ],
  );
  const [added] = await tx.getAllAsync<{ id: number }>('SELECT last_insert_rowid() AS id', []);
  await linkTags(tx, added!.id, names);
  return added!.id;
}

/**
 * Rewrites a kept food's name and Macros, already judged by the domain (`newFood`), inside the caller's
 * transaction: Edit food's and a Recipe weighed again (#394). Given Tags, they take the place of its
 * own; given none, its own stay.
 */
export async function rewriteFood(
  tx: SqlStatements,
  id: number,
  { name, macros }: NewFood,
  tagNames?: readonly string[],
): Promise<void> {
  await tx.runAsync(
    'UPDATE foods SET name = ?, protein = ?, carbohydrate = ?, fat = ?, fibre = ?, alcohol = ? WHERE id = ?',
    [
      name,
      macros.protein,
      macros.carbohydrate,
      macros.fat,
      macros.fibre ?? null,
      macros.alcohol ?? null,
      id,
    ],
  );
  if (!tagNames) return;
  await tx.runAsync('DELETE FROM food_tags WHERE food_id = ?', [id]);
  await linkTags(tx, id, tagNames.map(tagName));
}

/**
 * Works out again each weighed Recipe that holds the food, from its Ingredients as they now stand and its
 * Cooked weight (CONTEXT.md, *Recipe*; #395). One Not weighed yet has no figures to work out.
 */
async function reworkRecipes(tx: SqlStatements, foodId: number) {
  const holding = await tx.getAllAsync<{ id: number; cooked_grams: number; food_id: number }>(
    `SELECT r.id, r.cooked_grams, r.food_id FROM recipes r
      WHERE r.cooked_grams IS NOT NULL
        AND EXISTS (SELECT 1 FROM recipe_ingredients i WHERE i.recipe_id = r.id AND i.food_id = ?)`,
    [foodId],
  );
  for (const recipe of holding) {
    const lines = await tx.getAllAsync<Row & { grams: number }>(
      `SELECT f.*, i.grams FROM recipe_ingredients i JOIN foods f ON f.id = i.food_id
        WHERE i.recipe_id = ? ORDER BY i.id`,
      [recipe.id],
    );
    const ingredients = lines.map((line) => ({ food: foodOfRow(line), grams: line.grams }));
    const [made] = await tx.getAllAsync<{ name: string }>('SELECT name FROM foods WHERE id = ?', [
      recipe.food_id,
    ]);
    const macros = weighedMacros(ingredients, recipe.cooked_grams);
    await rewriteFood(tx, recipe.food_id, newFood({ name: made!.name, macros }));
  }
}

export class SqliteFoodStore implements FoodStore {
  constructor(private readonly db: SqlDatabase) {}

  async add(food: NewFood, tagNames: readonly string[] = []): Promise<number> {
    // The food, its new Tags and its links are kept together or not at all.
    return inTransaction(await withSchema(this.db), (tx) =>
      insertFood(tx, newFood(food), tagNames),
    );
  }

  async update(id: number, food: NewFood, tagNames?: readonly string[]): Promise<void> {
    // Judged before the database is touched.
    const judged = newFood(food);
    const db = await withSchema(this.db);
    // The food, its new Tags and its links, and the Recipes it is in, are rewritten together or not at all.
    await db.withTransactionAsync(async (tx) => {
      const kept = await tx.getAllAsync('SELECT id FROM foods WHERE id = ? AND retired = 0', [id]);
      if (kept.length === 0) throw new Error('The food is not kept');
      await rewriteFood(tx, id, judged, tagNames);
      await reworkRecipes(tx, id);
    });
  }

  // jscpd:ignore-start: every store's delete opens its schema and runs one statement, and the fake finds
  // a barcode as this does, on purpose; nothing to share.
  async delete(id: number): Promise<void> {
    const db = await withSchema(this.db);
    await db.runAsync('UPDATE foods SET retired = 1 WHERE id = ?', [id]);
  }

  async findByBarcode(barcode: string): Promise<Food | undefined> {
    // One phone's catalog: read whole, as list builds each Food with its Tags.
    return (await this.list()).find((food) => food.barcode === barcode);
  }
  // jscpd:ignore-end

  async list(): Promise<Food[]> {
    const db = await withSchema(this.db);
    // A Recipe's Food is not offered while the Recipe is Not weighed yet: its figures are the old
    // grams' (#394).
    const rows = await db.getAllAsync<Row>(
      `SELECT * FROM foods WHERE retired = 0 AND id NOT IN
         (SELECT food_id FROM recipes WHERE food_id IS NOT NULL AND cooked_grams IS NULL)
       ORDER BY id`,
      [],
    );
    const tagsOf = await readTags(db);
    return inNameOrder(rows.map((row) => ({ ...foodOfRow(row), tags: tagsOf(row.id) })));
  }
}

/**
 * Each kept food's Tags in tag order, read in one pass: the Foods list's, and a weighed Recipe's, whose
 * Food may be withheld from that list (#394).
 */
export async function readTags(db: SqlDatabase): Promise<(food: number) => Tag[]> {
  const links = await db.getAllAsync<{ food_id: number; id: number; name: string }>(
    `SELECT food_tags.food_id, tags.id, tags.name FROM food_tags
     JOIN tags ON tags.id = food_tags.tag_id
     JOIN foods ON foods.id = food_tags.food_id AND foods.retired = 0`,
    [],
  );
  // Grouped once, so that a long catalog is read in one pass over its links.
  const byFood = new Map<number, Tag[]>();
  for (const { food_id, id, name } of links) {
    const tags = byFood.get(food_id) ?? [];
    tags.push({ id, name });
    byFood.set(food_id, tags);
  }
  return (food) => inTagOrder(byFood.get(food) ?? []);
}
