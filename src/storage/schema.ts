import type { SqlDatabase } from './SqlDatabase';

/**
 * Every table, whichever store is called first. AUTOINCREMENT, so an id is never used again after a
 * delete. A food's macros are grams per 100 g, and NULL is not stated, which is not zero. A phone's
 * engine holds to its keys only where it is told to, on each connection.
 *
 * An entry is of a food, with its grams, or has a label of its own, and never half of each.
 *
 * There is one profile, in the row whose id is 1.
 *
 * A Tag's name is kept as typed, and `folded` is it lower-cased the way JavaScript does, across the
 * whole of Unicode, which SQLite's `lower()` and NOCASE do not; names that fold alike are one Tag. A
 * food's link to a Tag goes with either.
 *
 * Nothing is migrated in development (ADR 0008): after a change here, the app is deleted from the
 * phone before it is installed again.
 */
const SCHEMA = `
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS foods (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    protein REAL NOT NULL,
    carbohydrate REAL NOT NULL,
    fat REAL NOT NULL,
    fibre REAL,
    alcohol REAL,
    barcode TEXT,
    retired INTEGER NOT NULL DEFAULT 0 CHECK (retired IN (0, 1))
  );
  -- A barcode is on at most one Food that is not Retired; any number carry none.
  CREATE UNIQUE INDEX IF NOT EXISTS foods_barcode ON foods (barcode) WHERE barcode IS NOT NULL AND retired = 0;
  CREATE TABLE IF NOT EXISTS entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    day TEXT NOT NULL,
    food_id INTEGER REFERENCES foods (id),
    grams REAL,
    label TEXT,
    calories REAL NOT NULL,
    protein REAL,
    CHECK (
      (label IS NULL AND food_id IS NOT NULL AND grams IS NOT NULL AND protein IS NOT NULL)
      OR (label IS NOT NULL AND food_id IS NULL AND grams IS NULL)
    )
  );
  CREATE INDEX IF NOT EXISTS entries_by_day ON entries (day);
  CREATE TABLE IF NOT EXISTS profile (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    sex TEXT NOT NULL CHECK (sex IN ('male', 'female')),
    born TEXT NOT NULL,
    height_cm REAL NOT NULL,
    counts_calories INTEGER NOT NULL CHECK (counts_calories IN (0, 1))
  );
  CREATE TABLE IF NOT EXISTS weigh_ins (
    day TEXT PRIMARY KEY,
    kg REAL NOT NULL
  );
  CREATE TABLE IF NOT EXISTS reviews (
    day TEXT PRIMARY KEY,
    basis TEXT NOT NULL CHECK (basis IN ('seed', 'adaptive', 'held')),
    held_reason TEXT CHECK (
      (basis = 'held' AND held_reason IN ('log and scale disagree', 'short history', 'thin log', 'no weigh-in'))
      OR (basis <> 'held' AND held_reason IS NULL)
    ),
    trend_kg REAL NOT NULL,
    maintenance_kcal REAL NOT NULL,
    budget_kcal REAL NOT NULL,
    protein_floor_g REAL NOT NULL
  );
  CREATE TABLE IF NOT EXISTS changed_card_closed (
    day TEXT PRIMARY KEY
  );
  CREATE TABLE IF NOT EXISTS tags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    folded TEXT NOT NULL UNIQUE
  );
  CREATE TABLE IF NOT EXISTS food_tags (
    food_id INTEGER NOT NULL REFERENCES foods (id) ON DELETE CASCADE,
    tag_id INTEGER NOT NULL REFERENCES tags (id) ON DELETE CASCADE,
    PRIMARY KEY (food_id, tag_id)
  );
  CREATE TABLE IF NOT EXISTS goals (
    id INTEGER PRIMARY KEY,
    set_on TEXT NOT NULL,
    start_kg REAL NOT NULL,
    target_kg REAL NOT NULL,
    rate_kg_a_week REAL NOT NULL,
    reached_on TEXT,
    running INTEGER NOT NULL CHECK (running IN (0, 1))
  );
`;

/** Made on every call rather than once, so a call after one that failed can succeed. */
export async function withSchema(db: SqlDatabase): Promise<SqlDatabase> {
  await db.execAsync(SCHEMA);
  // A database made before a Food could be retired: every Food it holds is kept, not Retired.
  const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(foods)', []);
  if (!columns.some(({ name }) => name === 'retired')) {
    await db.execAsync(
      'ALTER TABLE foods ADD COLUMN retired INTEGER NOT NULL DEFAULT 0 CHECK (retired IN (0, 1))',
    );
  }
  // A barcode is on at most one Food that is not Retired; any number carry none. Made once the
  // column is there, in place of the index that held every Food to it.
  await db.execAsync(`
    DROP INDEX IF EXISTS foods_barcode;
    CREATE UNIQUE INDEX IF NOT EXISTS foods_live_barcode ON foods (barcode)
      WHERE barcode IS NOT NULL AND retired = 0;
  `);
  return db;
}
