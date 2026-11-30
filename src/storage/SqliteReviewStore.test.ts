import { BetterSqliteDatabase } from './BetterSqliteDatabase';
import { SqliteReviewStore, writeReview } from './SqliteReviewStore';
import { withSchema } from './schema';

const REVIEW = {
  basis: 'seed' as const,
  trendKg: 81.8,
  maintenanceKcal: 2441.95,
  budgetKcal: 2441.95,
  proteinFloorG: 163.6,
};

describe('SqliteReviewStore', () => {
  it('gives back reviews unrounded, oldest first, a review for a day replacing those on or after it', async () => {
    // Given reviews on the 20th and the 27th, and then one for the 27th again
    const db = await withSchema(new BetterSqliteDatabase());
    await writeReview(db, { ...REVIEW, day: '2026-11-27' });
    await writeReview(db, { ...REVIEW, day: '2026-11-20', budgetKcal: 2500.5 });
    await writeReview(db, { ...REVIEW, day: '2026-11-27', trendKg: 82 });

    // When they are listed from a store opened again
    const listed = await new SqliteReviewStore(db).list();

    // Then the 20th's stands, and the 27th's is the last saved
    expect(listed).toEqual([
      { ...REVIEW, day: '2026-11-20', budgetKcal: 2500.5 },
      { ...REVIEW, day: '2026-11-27', trendKg: 82 },
    ]);
  });
});
