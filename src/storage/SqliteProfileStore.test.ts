import { BetterSqliteDatabase } from './BetterSqliteDatabase';
import { SqliteProfileStore, writeProfile } from './SqliteProfileStore';
import { withSchema } from './schema';

const PROFILE = {
  sex: 'female',
  born: '1984-03-14',
  heightCm: 168.5,
} as const;

describe('SqliteProfileStore', () => {
  it('gives back a profile as it was saved, to a store opened again', async () => {
    // Given a profile saved, and a store opened again on the same database
    const db = await withSchema(new BetterSqliteDatabase());
    await writeProfile(db, PROFILE);
    const reopened = new SqliteProfileStore(db);

    // When the profile is read
    const read = await reopened.read();

    // Then it is the one saved
    expect(read).toEqual(PROFILE);
  });

  it('keeps only the last profile saved, sex, birth date and height all', async () => {
    // Given a profile saved, and then another
    const db = await withSchema(new BetterSqliteDatabase());
    await writeProfile(db, PROFILE);
    await writeProfile(db, { sex: 'male', born: '1990-01-02', heightCm: 181 });

    // When the profile is read
    const read = await new SqliteProfileStore(db).read();

    // Then it is the second
    expect(read).toEqual({ sex: 'male', born: '1990-01-02', heightCm: 181 });
  });

  it('reads a profile stored as weight only as its sex, birth date and height alone', async () => {
    // Given a profile saved as weight only before every user counted calories
    const db = await withSchema(new BetterSqliteDatabase());
    await db.runAsync(
      'INSERT INTO profile (id, sex, born, height_cm, counts_calories) VALUES (1, ?, ?, ?, 0)',
      ['male', '1992-05-01', 180],
    );

    // When the profile is read
    const read = await new SqliteProfileStore(db).read();

    // Then it holds the details alone, with nothing of the old setting (CONTEXT.md, *Profile*)
    expect(read).toEqual({ sex: 'male', born: '1992-05-01', heightCm: 180 });
  });

  it('stores every profile saved as counting calories, the column the schema still holds', async () => {
    // Given a database
    const db = await withSchema(new BetterSqliteDatabase());

    // When a profile is saved
    await writeProfile(db, PROFILE);

    // Then its row counts calories (CONTEXT.md, *Profile*)
    const rows = await db.getAllAsync<{ counts_calories: number }>(
      'SELECT counts_calories FROM profile',
      [],
    );
    expect(rows).toEqual([{ counts_calories: 1 }]);
  });

  it('has none before one is saved', async () => {
    // Given a database nothing was saved in
    const store = new SqliteProfileStore(new BetterSqliteDatabase());

    // When the profile is read
    const read = await store.read();

    // Then there is none, and not an empty one
    expect(read).toBeUndefined();
  });
});
