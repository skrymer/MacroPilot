import type { Review } from '@/domain/review';

import type { ReviewStore } from './ReviewStore';
import { withSchema } from './schema';
import type { SqlDatabase, SqlStatements } from './SqlDatabase';

type Row = {
  day: string;
  basis: Review['basis'];
  held_reason: NonNullable<Review['heldReason']> | null;
  trend_kg: number;
  maintenance_kcal: number;
  budget_kcal: number;
  protein_floor_g: number;
};

/** Keeps `review`, replacing the one on its day; one dated after it stands. */
export async function writeReview(tx: SqlStatements, review: Review): Promise<void> {
  await tx.runAsync(
    'INSERT OR REPLACE INTO reviews (day, basis, held_reason, trend_kg, maintenance_kcal, budget_kcal, protein_floor_g) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [
      review.day,
      review.basis,
      review.heldReason ?? null,
      review.trendKg,
      review.maintenanceKcal,
      review.budgetKcal,
      review.proteinFloorG,
    ],
  );
}

/** Every review kept, oldest first. */
export async function listReviews(db: SqlStatements): Promise<Review[]> {
  const rows = await db.getAllAsync<Row>('SELECT * FROM reviews ORDER BY day', []);
  return rows.map((row) => ({
    day: row.day,
    basis: row.basis,
    ...(row.held_reason !== null && { heldReason: row.held_reason }),
    trendKg: row.trend_kg,
    maintenanceKcal: row.maintenance_kcal,
    budgetKcal: row.budget_kcal,
    proteinFloorG: row.protein_floor_g,
  }));
}

export class SqliteReviewStore implements ReviewStore {
  constructor(private readonly db: SqlDatabase) {}

  async list(): Promise<Review[]> {
    return listReviews(await withSchema(this.db));
  }
}
