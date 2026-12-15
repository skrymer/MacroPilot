import type { Profile } from '@/domain/profile';

import { BetterSqliteDatabase } from './BetterSqliteDatabase';
import { withSchema } from './schema';
import { SqliteProfileStore } from './SqliteProfileStore';

/**
 * For tests: the phone's own store, over a profile saved as weight only before every user counted
 * calories, a row the schema still holds.
 */
export async function storedAsWeightOnly({ sex, born, heightCm }: Profile) {
  const db = await withSchema(new BetterSqliteDatabase());
  await db.runAsync(
    'INSERT INTO profile (id, sex, born, height_cm, counts_calories) VALUES (1, ?, ?, ?, 0)',
    [sex, born, heightCm],
  );
  return new SqliteProfileStore(db);
}
