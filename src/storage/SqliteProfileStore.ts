import type { Profile } from '@/domain/profile';

import type { ProfileStore } from './ProfileStore';
import { withSchema } from './schema';
import type { SqlDatabase, SqlStatements } from './SqlDatabase';

type Row = {
  sex: Profile['sex'];
  born: string;
  height_cm: number;
  counts_calories: number;
};

/** The one Profile, or undefined before one is saved. */
export async function readProfile(db: SqlStatements): Promise<Profile | undefined> {
  const [row] = await db.getAllAsync<Row>('SELECT * FROM profile WHERE id = 1', []);
  if (row === undefined) return undefined;
  const { sex, born, height_cm, counts_calories } = row;
  return { sex, born, heightCm: height_cm, countsCalories: counts_calories === 1 };
}

/** Keeps `profile` in place of the one before. */
export async function writeProfile(
  db: SqlStatements,
  { sex, born, heightCm, countsCalories }: Profile,
): Promise<void> {
  await db.runAsync(
    'INSERT OR REPLACE INTO profile (id, sex, born, height_cm, counts_calories) VALUES (1, ?, ?, ?, ?)',
    [sex, born, heightCm, countsCalories ? 1 : 0],
  );
}

export class SqliteProfileStore implements ProfileStore {
  constructor(private readonly db: SqlDatabase) {}

  async read(): Promise<Profile | undefined> {
    return readProfile(await withSchema(this.db));
  }

  async save(profile: Profile): Promise<void> {
    await writeProfile(await withSchema(this.db), profile);
  }
}
