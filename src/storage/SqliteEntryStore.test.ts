import { estimatedEntry, weighedEntry } from '@/domain/entry';

import { BetterSqliteDatabase } from './BetterSqliteDatabase';
import { SqliteEntryStore } from './SqliteEntryStore';
import { SqliteFoodStore } from './SqliteFoodStore';

const OATS = { name: 'rolled OATS', macros: { protein: 13.2, carbohydrate: 56.1, fat: 6.5 } };

/** A database with a food in it, as it is kept. */
const withFood = async (food: typeof OATS) => {
  const db = new BetterSqliteDatabase();
  const foods = new SqliteFoodStore(db);
  await foods.add(food);
  const [kept] = await foods.list();
  if (kept === undefined) throw new Error('The food was not kept');
  return { db, food: kept };
};

describe('SqliteEntryStore', () => {
  it('gives back a weighed entry as it was logged, under its food’s name', async () => {
    // Given an entry added to a store, and a store opened again on the same database
    const { db, food } = await withFood(OATS);
    const entry = weighedEntry(food, 80, '2026-11-24');
    await new SqliteEntryStore(db).add(entry);
    const reopened = new SqliteEntryStore(db);

    // When its day is listed
    const entries = await reopened.listOn('2026-11-24');

    // Then it is there, each figure in its own place
    expect(entries).toEqual([{ ...entry, id: 1, name: 'rolled OATS' }]);
  });

  it('gives back estimates as they were logged among weighed entries, protein not stated or none', async () => {
    // Given a weighed entry between an estimate that states no protein and one that states 0
    const { db, food } = await withFood(OATS);
    const store = new SqliteEntryStore(db);
    const lunch = estimatedEntry({ label: ' pub LUNCH ', calories: 850.5 }, '2026-11-24');
    const oats = weighedEntry(food, 80, '2026-11-24');
    const broth = estimatedEntry({ label: 'broth', calories: 1, protein: 0 }, '2026-11-24');
    for (const entry of [lunch, oats, broth]) await store.add(entry);

    // When their day is listed
    const entries = await new SqliteEntryStore(db).listOn('2026-11-24');

    // Then each is there in order, an estimate under its own label, and with no food's figures
    expect(entries).toStrictEqual([
      { ...lunch, id: 1, name: ' pub LUNCH ' },
      { ...oats, id: 2, name: 'rolled OATS' },
      { ...broth, id: 3, name: 'broth' },
    ]);
  });

  it('lists one day alone, oldest first, with a zero still zero', async () => {
    // Given a food of no calories logged on three days, twice on one
    const nothing = { protein: 0, carbohydrate: 0, fat: 0 };
    const { db, food } = await withFood({ name: 'coffee', macros: nothing });
    const store = new SqliteEntryStore(db);
    for (const [grams, day] of [
      [250, '2026-11-24'],
      [100, '2026-11-25'],
      [90, '2026-11-24'],
      [50, '2026-11-23'],
    ] as const) {
      await store.add(weighedEntry(food, grams, day));
    }

    // When one of them is listed
    const entries = await store.listOn('2026-11-24');

    // Then it has its own two, in the order they were logged
    expect(
      entries.map((entry) => [
        entry.id,
        'grams' in entry && entry.grams,
        entry.calories,
        entry.protein,
      ]),
    ).toEqual([
      [1, 250, 0, 0],
      [3, 90, 0, 0],
    ]);
  });

  it('keeps an entry’s figures and takes its name, when its food changes after', async () => {
    // Given an entry logged of a food that was renamed and whose macros were changed after
    const { db, food } = await withFood(OATS);
    const store = new SqliteEntryStore(db);
    const entry = weighedEntry(food, 80, '2026-11-24');
    await store.add(entry);
    await db.runAsync('UPDATE foods SET name = ?, protein = ?', ['porridge', 99]);

    // When its day is listed
    const [listed] = await store.listOn('2026-11-24');

    // Then it has the food's name now, and the figures it was logged with
    expect(listed).toEqual({ ...entry, id: 1, name: 'porridge' });
  });

  it.each([
    ['both a food and a label', "1, 80, 'lunch', 100, 10"],
    ['neither', 'NULL, NULL, NULL, 100, 10'],
    ['a food and no grams', '1, NULL, NULL, 100, 10'],
    ['a label and grams', "NULL, 80, 'lunch', 100, 10"],
    ['a food and no protein', '1, 80, NULL, 100, NULL'],
  ])('keeps no entry of %s, whoever writes it', async (_, values) => {
    // Given a database with a food in it
    const { db } = await withFood(OATS);
    const store = new SqliteEntryStore(db);
    await store.listOn('2026-11-24');

    // When such an entry is written past the store
    const writing = db.runAsync(
      `INSERT INTO entries (day, food_id, grams, label, calories, protein) VALUES ('2026-11-24', ${values})`,
      [],
    );

    // Then the table refuses it
    await expect(writing).rejects.toThrow('CHECK');
    expect(await store.listOn('2026-11-24')).toEqual([]);
  });

  it('deletes one entry for good, and never gives its id to another', async () => {
    // Given three entries of a day
    const { db, food } = await withFood(OATS);
    const store = new SqliteEntryStore(db);
    const lunch = estimatedEntry({ label: 'lunch', calories: 850 }, '2026-11-24');
    for (const entry of [weighedEntry(food, 80, '2026-11-24'), lunch, lunch]) {
      await store.add(entry);
    }

    // When the last is deleted, and deleted again
    await store.delete(3);
    await store.delete(3);

    // Then the others are there, and the next has an id of its own
    await store.add(lunch);
    const entries = await new SqliteEntryStore(db).listOn('2026-11-24');
    expect(entries.map(({ id }) => id)).toEqual([1, 2, 4]);
  });

  it('finds nothing on a phone that has kept nothing', async () => {
    // Given a database nothing was ever kept in
    const store = new SqliteEntryStore(new BetterSqliteDatabase());

    // When a day is listed
    const entries = await store.listOn('2026-11-24');

    // Then there is nothing on it, rather than a fault
    expect(entries).toEqual([]);
  });

  it('gives the day and calories of every entry from a day on, oldest first, none before it', async () => {
    // Given estimates on the 13th, the 20th and the 14th
    const store = new SqliteEntryStore(new BetterSqliteDatabase());
    await store.add(estimatedEntry({ label: 'Lunch', calories: 500 }, '2026-11-13'));
    await store.add(estimatedEntry({ label: 'Dinner', calories: 812.5 }, '2026-11-20'));
    await store.add(estimatedEntry({ label: 'Lunch', calories: 600 }, '2026-11-14'));

    // When the calories from the 14th on are read
    const read = await store.listCaloriesFrom('2026-11-14');

    // Then the 14th's and the 20th's, unrounded, each with the label an estimate has
    expect(read).toEqual([
      { day: '2026-11-14', calories: 600, label: 'Lunch' },
      { day: '2026-11-20', calories: 812.5, label: 'Dinner' },
    ]);
  });

  it('gives a weighed entry’s calories with no label', async () => {
    // Given 80 g of oats weighed on the 24th
    const { db, food } = await withFood(OATS);
    const store = new SqliteEntryStore(db);
    const entry = weighedEntry(food, 80, '2026-11-24');
    await store.add(entry);

    // When the calories from the 24th on are read
    const read = await store.listCaloriesFrom('2026-11-24');

    // Then the oats' day and calories, as logged, and no label at all
    expect(read).toEqual([{ day: '2026-11-24', calories: entry.calories }]);
    expect(read[0]).not.toHaveProperty('label');
  });

  it('lists the entries between two days, both ends kept, none outside', async () => {
    // Given oats weighed on 4, 5 and 11 Dec, and an estimate on the 12th, each its own figures
    const { db, food } = await withFood(OATS);
    const store = new SqliteEntryStore(db);
    for (const day of ['2026-12-04', '2026-12-05', '2026-12-11']) {
      await store.add(weighedEntry(food, 80, day));
    }
    await store.add(estimatedEntry({ label: 'Curry', calories: 600 }, '2026-12-12'));

    // When 5 to 11 Dec are listed
    const entries = await store.listBetween('2026-12-05', '2026-12-11');

    // Then the 5th's and the 11th's oats, under the food's name
    expect(entries).toEqual([
      { ...weighedEntry(food, 80, '2026-12-05'), id: 2, name: 'rolled OATS' },
      { ...weighedEntry(food, 80, '2026-12-11'), id: 3, name: 'rolled OATS' },
    ]);
  });

  it('gives each day with an entry between two days once, both ends kept, oldest first', async () => {
    // Given estimates on 30 Nov, 1 Dec twice, 31 Dec, 15 Dec and 1 Jan
    const store = new SqliteEntryStore(new BetterSqliteDatabase());
    for (const day of [
      '2026-11-30',
      '2026-12-01',
      '2026-12-31',
      '2026-12-01',
      '2026-12-15',
      '2027-01-01',
    ]) {
      await store.add(estimatedEntry({ label: 'Lunch', calories: 500 }, day));
    }

    // When the days logged from 1 to 31 December are read
    const days = await store.daysLoggedBetween('2026-12-01', '2026-12-31');

    // Then the 1st once, the 15th and the 31st; neither day outside
    expect(days).toEqual(['2026-12-01', '2026-12-15', '2026-12-31']);
  });

  it('tallies each food logged by weight between two days, both ends kept, estimates left out', async () => {
    // Given oats weighed on the 3rd, 10th and 2 Dec, and on the days just outside, and an estimate in between
    const { db, food } = await withFood(OATS);
    const store = new SqliteEntryStore(db);
    for (const day of ['2026-11-02', '2026-11-03', '2026-11-10', '2026-12-02', '2026-12-03']) {
      await store.add(weighedEntry(food, 80, day));
    }
    await store.add(estimatedEntry({ label: 'pub lunch', calories: 850 }, '2026-11-20'));

    // When the tallies from 3 Nov to 2 Dec are read
    const tallies = await store.tallyWeighedBetween('2026-11-03', '2026-12-02');

    // Then the oats count three, last on 2 Dec, and the estimate counts nothing
    expect(tallies).toEqual([{ foodId: food.id, count: 3, latestDay: '2026-12-02' }]);
  });

  it('tallies each food apart, with its own count and latest day', async () => {
    // Given oats weighed on the 3rd and 10th, and skyr on the 5th
    const { db, food: oats } = await withFood(OATS);
    const foods = new SqliteFoodStore(db);
    await foods.add({ name: 'skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } });
    const skyr = (await foods.list()).find(({ name }) => name === 'skyr')!;
    const store = new SqliteEntryStore(db);
    await store.add(weighedEntry(oats, 80, '2026-11-03'));
    await store.add(weighedEntry(skyr, 150, '2026-11-05'));
    await store.add(weighedEntry(oats, 80, '2026-11-10'));

    // When the tallies from 3 Nov to 2 Dec are read
    const tallies = await store.tallyWeighedBetween('2026-11-03', '2026-12-02');

    // Then each food has its own
    expect(tallies).toHaveLength(2);
    expect(tallies).toEqual(
      expect.arrayContaining([
        { foodId: oats.id, count: 2, latestDay: '2026-11-10' },
        { foodId: skyr.id, count: 1, latestDay: '2026-11-05' },
      ]),
    );
  });

  it('rewrites a weighed entry’s grams, calories and protein, and leaves its day and its food', async () => {
    // Given 80 g of oats logged on the 24th
    const { db, food } = await withFood(OATS);
    const store = new SqliteEntryStore(db);
    await store.add(weighedEntry(food, 80, '2026-11-24'));
    const [logged] = await store.listOn('2026-11-24');

    // When it is updated to 50 g, 100 kcal and 4 g protein, with another day in the entry it is given
    await store.update(logged!.id, {
      day: '2026-12-01',
      foodId: food.id,
      grams: 50,
      calories: 100,
      protein: 4,
    });

    // Then it is the same entry on the 24th, of the same food, with those figures
    expect(await store.listOn('2026-11-24')).toEqual([
      {
        id: logged!.id,
        day: '2026-11-24',
        foodId: food.id,
        grams: 50,
        calories: 100,
        protein: 4,
        name: 'rolled OATS',
      },
    ]);
    expect(await store.listOn('2026-12-01')).toEqual([]);
  });

  it('rewrites an estimate’s label, calories and protein, a protein not stated kept not stated and not 0', async () => {
    // Given an estimate of 850 kcal with 30 g protein
    const db = new BetterSqliteDatabase();
    const store = new SqliteEntryStore(db);
    await store.add(
      estimatedEntry({ label: 'pub LUNCH', calories: 850, protein: 30 }, '2026-11-24'),
    );
    const [logged] = await store.listOn('2026-11-24');

    // When it is updated to another label and 700 kcal, with no protein stated
    await store.update(
      logged!.id,
      estimatedEntry({ label: 'Pub lunch', calories: 700 }, '2026-11-24'),
    );

    // Then it has the new label and calories, and its protein is not stated
    expect(await store.listOn('2026-11-24')).toEqual([
      {
        id: logged!.id,
        day: '2026-11-24',
        label: 'Pub lunch',
        calories: 700,
        protein: undefined,
        name: 'Pub lunch',
      },
    ]);
  });

  it('gives an entry its food’s name as it is now, with the figures it was logged with, on every day', async () => {
    // Given 80 g of oats logged on two days, and the food then renamed and its protein corrected
    const { db, food } = await withFood(OATS);
    const entries = new SqliteEntryStore(db);
    await entries.add(weighedEntry(food, 80, '2026-11-24'));
    await entries.add(weighedEntry(food, 50, '2026-11-25'));
    await new SqliteFoodStore(db).update(food.id, {
      name: 'Rolled oats',
      macros: { protein: 20, carbohydrate: 56.1, fat: 6.5 },
    });

    // When both days are listed
    const first = await entries.listOn('2026-11-24');
    const second = await entries.listOn('2026-11-25');

    // Then each entry reads the new name, and keeps the protein it was logged with (10.56 g of 80 g, and 6.6 g of 50 g)
    expect(first.map(({ name, protein }) => [name, protein])).toEqual([['Rolled oats', 10.56]]);
    expect(second.map(({ name, protein }) => [name, protein])).toEqual([['Rolled oats', 6.6]]);
  });
});

const BROCCOLI = {
  key: 'F001905',
  name: 'Broccoli',
  macros: { protein: 4, carbohydrate: 1.2, fat: 0.4, fibre: 3.5 },
};

describe('SqliteEntryStore, logging a Common food', () => {
  it('makes the Food from the Common food, linked to it, and logs the Weighed Entry of it', async () => {
    // Given a database with no foods
    const db = new BetterSqliteDatabase();

    // When 150 g of broccoli is logged from the catalog on 16 December
    const logged = await new SqliteEntryStore(db).addOfCommonFood(BROCCOLI, 150, '2026-12-16');

    // Then Broccoli is a Food linked to F001905, and the day holds 150 g of it: 31.4 kcal a 100 g
    // (4 × 4 + 1.2 × 4 + 0.4 × 9 + 3.5 × 2) is 47.1 kcal, and 6 g of protein
    const entry = { id: 1, day: '2026-12-16', foodId: 1, grams: 150, name: 'Broccoli' };
    expect(await new SqliteFoodStore(db).list()).toEqual([
      { id: 1, name: 'Broccoli', macros: BROCCOLI.macros, commonKey: 'F001905', tags: [] },
    ]);
    const [kept] = await new SqliteEntryStore(db).listOn('2026-12-16');
    expect(kept).toEqual({ ...entry, calories: expect.closeTo(47.1), protein: 6 });
    expect(logged).toEqual(kept);
  });

  it('logs the Food already made from the Common food, under its name now, making no second one', async () => {
    // Given broccoli logged once from the catalog, and its Food since renamed
    const db = new BetterSqliteDatabase();
    const entries = new SqliteEntryStore(db);
    await entries.addOfCommonFood(BROCCOLI, 150, '2026-12-16');
    await new SqliteFoodStore(db).update(1, { name: 'Broccoli florets', macros: BROCCOLI.macros });

    // When broccoli is logged from the catalog again
    const logged = await entries.addOfCommonFood(BROCCOLI, 100, '2026-12-17');

    // Then the one Food is kept, and the new Entry is of it, under its name now
    expect((await new SqliteFoodStore(db).list()).map(({ id, name }) => [id, name])).toEqual([
      [1, 'Broccoli florets'],
    ]);
    expect(logged).toEqual(expect.objectContaining({ foodId: 1, name: 'Broccoli florets' }));
  });

  it('makes the Food anew once the one made from the Common food is Retired', async () => {
    // Given broccoli logged once from the catalog, and its Food since deleted
    const db = new BetterSqliteDatabase();
    const entries = new SqliteEntryStore(db);
    await entries.addOfCommonFood(BROCCOLI, 150, '2026-12-16');
    await new SqliteFoodStore(db).delete(1);

    // When broccoli is logged from the catalog again
    const logged = await entries.addOfCommonFood(BROCCOLI, 100, '2026-12-17');

    // Then a new Food is made, linked to it, and the Entry is of that one
    expect(await new SqliteFoodStore(db).list()).toEqual([
      expect.objectContaining({ id: 2, name: 'Broccoli', commonKey: 'F001905' }),
    ]);
    expect(logged).toEqual(expect.objectContaining({ foodId: 2 }));
  });

  it.each([
    [
      'foods',
      "CREATE TRIGGER refuse BEFORE INSERT ON foods BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
    [
      'entries',
      "CREATE TRIGGER refuse BEFORE INSERT ON entries BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
  ])(
    'keeps neither the Food nor the Entry, rejecting with the refusal, when a write to %s is refused; and logs after',
    async (_table, refusal) => {
      // Given a database that refuses a write to the table
      const db = new BetterSqliteDatabase();
      const entries = new SqliteEntryStore(db);
      await new SqliteFoodStore(db).list();
      await db.execAsync(refusal);

      // When 150 g of broccoli is logged from the catalog
      const logging = entries.addOfCommonFood(BROCCOLI, 150, '2026-12-16');

      // Then it rejects with the refusal, and no Food or Entry is kept; once allowed, it logs
      await expect(logging).rejects.toThrow('refused');
      expect(await new SqliteFoodStore(db).list()).toEqual([]);
      expect(await entries.listOn('2026-12-16')).toEqual([]);
      await db.execAsync('DROP TRIGGER refuse;');
      await entries.addOfCommonFood(BROCCOLI, 150, '2026-12-16');
      expect((await entries.listOn('2026-12-16')).map(({ name }) => name)).toEqual(['Broccoli']);
    },
  );
});

describe('SqliteEntryStore, on a database made before Common foods', () => {
  it('logs a Common food on a database made before Common foods, keeping its Foods unlinked', async () => {
    // Given a phone's database as it was made before Common foods, holding Skyr
    const db = new BetterSqliteDatabase();
    await db.execAsync(`
      CREATE TABLE foods (
        id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, protein REAL NOT NULL,
        carbohydrate REAL NOT NULL, fat REAL NOT NULL, fibre REAL, alcohol REAL, barcode TEXT,
        retired INTEGER NOT NULL DEFAULT 0 CHECK (retired IN (0, 1))
      );
      CREATE TABLE entries (
        id INTEGER PRIMARY KEY AUTOINCREMENT, day TEXT NOT NULL, food_id INTEGER REFERENCES foods (id),
        grams REAL, label TEXT, calories REAL NOT NULL, protein REAL
      );
      INSERT INTO foods (name, protein, carbohydrate, fat) VALUES ('Skyr', 11, 4, 0.2);
    `);

    // When 150 g of broccoli is logged from the catalog
    await new SqliteEntryStore(db).addOfCommonFood(
      {
        key: 'F001905',
        name: 'Broccoli',
        macros: { protein: 4, carbohydrate: 1.2, fat: 0.4, fibre: 3.5 },
      },
      150,
      '2026-12-16',
    );

    // Then Broccoli is made linked to it, and Skyr is kept, linked to none
    expect(
      (await new SqliteFoodStore(db).list()).map(({ name, commonKey }) => [name, commonKey]),
    ).toEqual([
      ['Broccoli', 'F001905'],
      ['Skyr', undefined],
    ]);
  });
});

describe('SqliteEntryStore, a Common foods migration that fails part way', () => {
  it('keeps a database made before Common foods as it was when its migration fails part way, rejecting with the fault', async () => {
    // Given a database made before Common foods, with no barcode index and two live foods sharing a barcode
    const db = new BetterSqliteDatabase();
    await db.execAsync(`
      CREATE TABLE foods (
        id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, protein REAL NOT NULL,
        carbohydrate REAL NOT NULL, fat REAL NOT NULL, fibre REAL, alcohol REAL, barcode TEXT,
        retired INTEGER NOT NULL DEFAULT 0 CHECK (retired IN (0, 1))
      );
      INSERT INTO foods (name, protein, carbohydrate, fat, barcode) VALUES ('Skyr', 11, 4, 0.2, '5711953068881');
      INSERT INTO foods (name, protein, carbohydrate, fat, barcode) VALUES ('Skyr again', 11, 4, 0.2, '5711953068881');
    `);

    // When broccoli is logged from the catalog, and the barcode's index cannot be made
    const logging = new SqliteEntryStore(db).addOfCommonFood(BROCCOLI, 150, '2026-12-16');

    // Then it fails with that fault, and the foods table has no link column added
    await expect(logging).rejects.toThrow('UNIQUE constraint failed');
    const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(foods)', []);
    expect(columns.map(({ name }) => name)).not.toContain('common_key');
  });
});
