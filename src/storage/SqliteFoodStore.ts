import { inNameOrder, newFood, type Food, type NewFood } from '@/domain/food';
import { foldedTagName, inTagOrder, tagName, type Tag } from '@/domain/tag';

import type { FoodStore } from './FoodStore';
import { withSchema } from './schema';
import type { SqlDatabase } from './SqlDatabase';

type Row = {
  id: number;
  name: string;
  protein: number;
  carbohydrate: number;
  fat: number;
  fibre: number | null;
  alcohol: number | null;
  barcode: string | null;
};

export class SqliteFoodStore implements FoodStore {
  constructor(private readonly db: SqlDatabase) {}

  async add(food: NewFood, tagNames: readonly string[] = []): Promise<void> {
    const { name, macros } = newFood(food);
    const names = tagNames.map(tagName);
    const db = await withSchema(this.db);
    // The food, its new Tags and its links are kept together or not at all.
    await db.withTransactionAsync(async (tx) => {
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
      for (const tag of names) {
        await tx.runAsync('INSERT OR IGNORE INTO tags (name, folded) VALUES (?, ?)', [
          tag,
          foldedTagName(tag),
        ]);
        await tx.runAsync(
          'INSERT OR IGNORE INTO food_tags (food_id, tag_id) SELECT ?, id FROM tags WHERE folded = ?',
          [added!.id, foldedTagName(tag)],
        );
      }
    });
  }

  async update(id: number, food: NewFood, tagNames?: readonly string[]): Promise<void> {
    const { name, macros } = newFood(food);
    const db = await withSchema(this.db);
    // The food, its new Tags and its links are rewritten together or not at all.
    await db.withTransactionAsync(async (tx) => {
      const kept = await tx.getAllAsync('SELECT id FROM foods WHERE id = ? AND retired = 0', [id]);
      if (kept.length === 0) throw new Error('The food is not kept');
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
      for (const tag of tagNames.map(tagName)) {
        await tx.runAsync('INSERT OR IGNORE INTO tags (name, folded) VALUES (?, ?)', [
          tag,
          foldedTagName(tag),
        ]);
        await tx.runAsync(
          'INSERT OR IGNORE INTO food_tags (food_id, tag_id) SELECT ?, id FROM tags WHERE folded = ?',
          [id, foldedTagName(tag)],
        );
      }
    });
  }

  async delete(id: number): Promise<void> {
    const db = await withSchema(this.db);
    await db.runAsync('UPDATE foods SET retired = 1 WHERE id = ?', [id]);
  }

  async findByBarcode(barcode: string): Promise<Food | undefined> {
    // One phone's catalog: read whole, as list builds each Food with its Tags.
    return (await this.list()).find((food) => food.barcode === barcode);
  }

  async list(): Promise<Food[]> {
    const db = await withSchema(this.db);
    const rows = await db.getAllAsync<Row>('SELECT * FROM foods WHERE retired = 0 ORDER BY id', []);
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
    const tagsOf = (food: number) => inTagOrder(byFood.get(food) ?? []);
    return inNameOrder(
      rows.map(({ id, name, protein, carbohydrate, fat, fibre, alcohol, barcode }) => ({
        id,
        name,
        tags: tagsOf(id),
        macros: {
          protein,
          carbohydrate,
          fat,
          fibre: fibre ?? undefined,
          alcohol: alcohol ?? undefined,
        },
        barcode: barcode ?? undefined,
      })),
    );
  }
}
