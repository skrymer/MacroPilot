import type { Review } from '@/domain/review';

import type { ReviewStore } from './ReviewStore';
import { withSchema } from './schema';
import type { SqlDatabase, SqlStatements } from './SqlDatabase';

type Row = {
  day: string;
  basis: Review['basis'];
  trend_kg: number;
  maintenance_kcal: number;
  budget_kcal: number;
  protein_floor_g: number;
};

/**
 * Keeps `review`, replacing those on or after its day. Two statements: the caller runs them in a
 * transaction, so a write that fails between them has changed nothing.
 */
export async function writeReview(tx: SqlStatements, review: Review): Promise<void> {
  await tx.runAsync(
    'INSERT OR REPLACE INTO reviews (day, basis, trend_kg, maintenance_kcal, budget_kcal, protein_floor_g) VALUES (?, ?, ?, ?, ?, ?)',
    [
      review.day,
      review.basis,
      review.trendKg,
      review.maintenanceKcal,
      review.budgetKcal,
      review.proteinFloorG,
    ],
  );
  await tx.runAsync('DELETE FROM reviews WHERE day > ?', [review.day]);
}

/** Every review kept, oldest first. */
export async function listReviews(db: SqlStatements): Promise<Review[]> {
  const rows = await db.getAllAsync<Row>('SELECT * FROM reviews ORDER BY day', []);
  return rows.map((row) => ({
    day: row.day,
    basis: row.basis,
    trendKg: row.trend_kg,
    maintenanceKcal: row.maintenance_kcal,
    budgetKcal: row.budget_kcal,
    proteinFloorG: row.protein_floor_g,
  }));
}

export class SqliteReviewStore implements ReviewStore {
  constructor(private readonly db: SqlDatabase) {}

  async save(review: Review): Promise<void> {
    const db = await withSchema(this.db);
    await db.withTransactionAsync((tx) => writeReview(tx, review));
  }

  async list(): Promise<Review[]> {
    return listReviews(await withSchema(this.db));
  }
}
