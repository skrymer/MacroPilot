import { BetterSqliteDatabase } from './BetterSqliteDatabase';
import { SqliteChangedCardStore } from './SqliteChangedCardStore';

describe('SqliteChangedCardStore', () => {
  it('keeps each closing by its review’s day, to a store opened again', async () => {
    // Given the cards of the 21st's and the 28th's reviews closed, the 28th's twice
    const db = new BetterSqliteDatabase();
    const store = new SqliteChangedCardStore(db);
    await store.close('2026-11-28');
    await store.close('2026-11-21');
    await store.close('2026-11-28');

    // When the closings are read from a store opened again
    const closed = await new SqliteChangedCardStore(db).closed();

    // Then each day is there once, oldest first
    expect(closed).toEqual(['2026-11-21', '2026-11-28']);
  });
});
