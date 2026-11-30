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
  it('gives back reviews unrounded, oldest first, a review for a day replacing the one on it alone', async () => {
    // Given a review on the 27th, then one on the 20th, then the 20th's again
    const db = await withSchema(new BetterSqliteDatabase());
    await writeReview(db, { ...REVIEW, day: '2026-11-27', trendKg: 82 });
    await writeReview(db, { ...REVIEW, day: '2026-11-20' });
    await writeReview(db, { ...REVIEW, day: '2026-11-20', budgetKcal: 2500.5 });

    // When they are listed from a store opened again
    const listed = await new SqliteReviewStore(db).list();

    // Then the 20th's is the last saved, and the 27th's, dated after it, stands
    expect(listed).toEqual([
      { ...REVIEW, day: '2026-11-20', budgetKcal: 2500.5 },
      { ...REVIEW, day: '2026-11-27', trendKg: 82 },
    ]);
  });

  it('gives back a held review with its reason, and an adaptive one with none', async () => {
    // Given a held review of the 20th, for a thin log, and an adaptive one of the 27th
    const db = await withSchema(new BetterSqliteDatabase());
    await writeReview(db, {
      ...REVIEW,
      day: '2026-11-20',
      basis: 'held',
      heldReason: 'thin log',
    });
    await writeReview(db, { ...REVIEW, day: '2026-11-27', basis: 'adaptive' });

    // When they are listed
    const listed = await new SqliteReviewStore(db).list();

    // Then each keeps its basis, and the held one its reason
    expect(listed).toEqual([
      { ...REVIEW, day: '2026-11-20', basis: 'held', heldReason: 'thin log' },
      { ...REVIEW, day: '2026-11-27', basis: 'adaptive' },
    ]);
  });
});
