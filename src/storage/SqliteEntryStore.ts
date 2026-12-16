import type { WindowEntry } from '@/domain/adaptive';
import type { CommonFood } from '@/domain/commonFood';
import { isEstimated, weighedEntry, type Entry } from '@/domain/entry';
import { newFood } from '@/domain/food';
import type { Tally } from '@/domain/frequent';

import type { EntryStore, LoggedEntry } from './EntryStore';
import { withSchema } from './schema';
import { insertFood } from './SqliteFoodStore';
import { foodOfRow, type Row as FoodRow } from './SqliteFoodRow';
import { inTransaction, type SqlDatabase, type SqlStatements } from './SqlDatabase';

/** One kind or the other, as the table holds it to. */
type Row = { id: number; day: string; calories: number } & (
  | { label: null; foodId: number; grams: number; protein: number; foodName: string }
  | { label: string; protein: number | null }
);

/** An entry takes its food's name now, and its figures from when it was logged. An estimate has no food. */
const ENTRIES = `
  SELECT entries.id, day, food_id AS foodId, grams, label, calories, entries.protein,
    foods.name AS foodName
  FROM entries LEFT JOIN foods ON foods.id = food_id
`;

const BETWEEN = `${ENTRIES} WHERE day BETWEEN ? AND ? ORDER BY day, entries.id`;

function entryOf(row: Row): LoggedEntry {
  const { id, day, calories } = row;
  if (row.label !== null) {
    const { label, protein } = row;
    return { id, day, label, calories, protein: protein ?? undefined, name: label };
  }
  const { foodId, grams, protein, foodName } = row;
  return { id, day, foodId, grams, calories, protein, name: foodName };
}

/**
 * The calories of every entry dated on or after `from`, as `2026-11-15`, and an estimate's label:
 * what a review's window and Your weight read.
 */
export async function listCaloriesFrom(db: SqlStatements, from: string): Promise<WindowEntry[]> {
  const rows = await db.getAllAsync<{ day: string; calories: number; label: string | null }>(
    'SELECT day, calories, label FROM entries WHERE day >= ? ORDER BY day',
    [from],
  );
  return rows.map(({ label, ...entry }) => (label === null ? entry : { ...entry, label }));
}

export class SqliteEntryStore implements EntryStore {
  constructor(private readonly db: SqlDatabase) {}

  async add(entry: Entry): Promise<void> {
    const db = await withSchema(this.db);
    const { day, calories, protein } = entry;
    const [foodId, grams, label] = isEstimated(entry)
      ? [null, null, entry.label]
      : [entry.foodId, entry.grams, null];
    await db.runAsync(
      'INSERT INTO entries (day, food_id, grams, label, calories, protein) VALUES (?, ?, ?, ?, ?, ?)',
      [day, foodId, grams, label, calories, protein ?? null],
    );
  }

  async addOfCommonFood(common: CommonFood, grams: number, day: string): Promise<LoggedEntry> {
    // The Food and its Entry are kept together or not at all, and the look for a Food already made
    // is in the same turn as the make, so two saves at once make one.
    return inTransaction(await withSchema(this.db), async (tx) => {
      const [made] = await tx.getAllAsync<FoodRow>(
        'SELECT * FROM foods WHERE common_key = ? AND retired = 0',
        [common.key],
      );
      const food = made
        ? foodOfRow(made)
        : {
            ...common,
            id: await insertFood(tx, newFood({ ...common, commonKey: common.key }), []),
          };
      const { name } = food;
      const entry = weighedEntry(food, grams, day);
      await tx.runAsync(
        'INSERT INTO entries (day, food_id, grams, calories, protein) VALUES (?, ?, ?, ?, ?)',
        [entry.day, entry.foodId, entry.grams, entry.calories, entry.protein],
      );
      const [added] = await tx.getAllAsync<{ id: number }>('SELECT last_insert_rowid() AS id', []);
      return { ...entry, id: added!.id, name };
    });
  }

  async update(id: number, entry: Entry): Promise<void> {
    const db = await withSchema(this.db);
    const { calories, protein } = entry;
    // Its day and its food stay: a wrong day is a delete and a new Entry (CONTEXT.md, *Entry*).
    const [grams, label] = isEstimated(entry) ? [null, entry.label] : [entry.grams, null];
    await db.runAsync(
      'UPDATE entries SET grams = ?, label = ?, calories = ?, protein = ? WHERE id = ?',
      [grams, label, calories, protein ?? null, id],
    );
  }

  async delete(id: number): Promise<void> {
    const db = await withSchema(this.db);
    await db.runAsync('DELETE FROM entries WHERE id = ?', [id]);
  }

  async listCaloriesFrom(from: string): Promise<WindowEntry[]> {
    return listCaloriesFrom(await withSchema(this.db), from);
  }

  /** The days from `from` to `to`, both kept, with an entry, each once, oldest first. */
  async daysLoggedBetween(from: string, to: string): Promise<string[]> {
    const db = await withSchema(this.db);
    const rows = await db.getAllAsync<{ day: string }>(
      'SELECT DISTINCT day FROM entries WHERE day BETWEEN ? AND ? ORDER BY day',
      [from, to],
    );
    return rows.map(({ day }) => day);
  }

  /** Each food's count of Weighed Entries dated `from` to `to`, both kept, and its latest day. */
  async tallyWeighedBetween(from: string, to: string): Promise<Tally[]> {
    const db = await withSchema(this.db);
    return db.getAllAsync<Tally>(
      `SELECT food_id AS foodId, COUNT(*) AS count, MAX(day) AS latestDay FROM entries
       WHERE food_id IS NOT NULL AND day BETWEEN ? AND ? GROUP BY food_id`,
      [from, to],
    );
  }

  /** Dated `from` to `to`, both kept, oldest first. */
  async listBetween(from: string, to: string): Promise<LoggedEntry[]> {
    const db = await withSchema(this.db);
    const rows = await db.getAllAsync<Row>(BETWEEN, [from, to]);
    return rows.map(entryOf);
  }

  listOn(day: string): Promise<LoggedEntry[]> {
    return this.listBetween(day, day);
  }
}
