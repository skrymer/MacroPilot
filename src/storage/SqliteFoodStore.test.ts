import { weighedEntry } from '@/domain/entry';

import { BetterSqliteDatabase } from './BetterSqliteDatabase';
import { SqliteEntryStore } from './SqliteEntryStore';
import { SqliteFoodStore } from './SqliteFoodStore';

/** A phone's database as it was made before a Food could be retired, holding Skyr and an entry of it. */
async function madeBeforeRetired(): Promise<BetterSqliteDatabase> {
  const db = new BetterSqliteDatabase();
  await db.execAsync(`
    CREATE TABLE foods (
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, protein REAL NOT NULL,
      carbohydrate REAL NOT NULL, fat REAL NOT NULL, fibre REAL, alcohol REAL, barcode TEXT
    );
    CREATE UNIQUE INDEX foods_barcode ON foods (barcode) WHERE barcode IS NOT NULL;
    CREATE TABLE entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT, day TEXT NOT NULL, food_id INTEGER REFERENCES foods (id),
      grams REAL, label TEXT, calories REAL NOT NULL, protein REAL
    );
    INSERT INTO foods (name, protein, carbohydrate, fat, barcode) VALUES ('Skyr', 11, 4, 0.2, '5711953068881');
    INSERT INTO entries (day, food_id, grams, calories, protein) VALUES ('2026-12-01', 1, 150, 99.3, 16.5);
  `);
  return db;
}

describe('SqliteFoodStore', () => {
  it('gives back a food as it was added, its name as typed and a zero still zero', async () => {
    // Given a food added to a store, and a store opened again on the same database
    const db = new BetterSqliteDatabase();
    await new SqliteFoodStore(db).add({
      name: ' rolled OATS ',
      macros: { protein: 13.2, carbohydrate: 0, fat: 6.5 },
    });
    const reopened = new SqliteFoodStore(db);

    // When the foods are listed
    const foods = await reopened.list();

    // Then the food is there, each macro in its own place, and with no Tags
    expect(foods).toEqual([
      {
        id: 1,
        name: ' rolled OATS ',
        macros: { protein: 13.2, carbohydrate: 0, fat: 6.5 },
        tags: [],
      },
    ]);
  });

  it('keeps a figure not stated apart from a zero', async () => {
    // Given a food that states neither fibre nor alcohol, one that has none of either, and one with both
    const store = new SqliteFoodStore(new BetterSqliteDatabase());
    const stated = { protein: 1, carbohydrate: 2, fat: 3 };
    await store.add({ name: 'a', macros: stated });
    await store.add({ name: 'b', macros: { ...stated, fibre: 0, alcohol: 0 } });
    await store.add({ name: 'c', macros: { ...stated, fibre: 16.8, alcohol: 10.257 } });

    // When they are listed
    const foods = await store.list();

    // Then each is as it was added
    expect(foods.map(({ macros }) => macros)).toStrictEqual([
      { ...stated, fibre: undefined, alcohol: undefined },
      { ...stated, fibre: 0, alcohol: 0 },
      { ...stated, fibre: 16.8, alcohol: 10.257 },
    ]);
  });

  it('lists foods in order of name, whatever their case', async () => {
    // Given foods added in no order
    const store = new SqliteFoodStore(new BetterSqliteDatabase());
    const macros = { protein: 1, carbohydrate: 2, fat: 3 };
    for (const name of ['oats', 'Zucchini', 'Milk', 'apple']) await store.add({ name, macros });

    // When they are listed
    const foods = await store.list();

    // Then they are in order
    expect(foods.map(({ name }) => name)).toEqual(['apple', 'Milk', 'oats', 'Zucchini']);
  });

  it('leaves out only the one food deleted of three of one name, its id given to no other', async () => {
    // Given three foods of one name, on a database opened again after
    const db = new BetterSqliteDatabase();
    const store = new SqliteFoodStore(db);
    const macros = { protein: 1, carbohydrate: 2, fat: 3 };
    for (const name of ['oats', 'oats', 'oats']) await store.add({ name, macros });

    // When the last is deleted
    await store.delete(3);

    // Then it alone is left out of the list, and a food added after has an id of its own
    const reopened = new SqliteFoodStore(db);
    await reopened.add({ name: 'oats', macros });
    expect((await reopened.list()).map(({ id }) => id)).toEqual([1, 2, 4]);
  });

  it('retires a food that has an entry, which keeps its name and figures, on an engine that does not hold to its keys unasked', async () => {
    // Given a logged food, in a database that starts as a phone's does
    const db = new BetterSqliteDatabase();
    const store = new SqliteFoodStore(db);
    await store.add({ name: 'oats', macros: { protein: 1, carbohydrate: 2, fat: 3 } });
    const [food] = await store.list();
    if (food === undefined) throw new Error('The food was not kept');
    await new SqliteEntryStore(db).add(weighedEntry(food, 80, '2026-11-24'));
    await db.execAsync('PRAGMA foreign_keys = OFF');

    // When it is deleted
    await store.delete(food.id);

    // Then it is listed no more, and its entry keeps its name and figures (39 kcal and 1 g protein a 100 g, at 80 g)
    expect(await store.list()).toEqual([]);
    expect(await new SqliteEntryStore(db).listOn('2026-11-24')).toEqual([
      expect.objectContaining({ name: 'oats', grams: 80, calories: 31.2, protein: 0.8 }),
    ]);
  });

  it('holds a logged food’s row to its entries, whoever deletes it', async () => {
    // Given a logged food, in a database that starts as a phone's does
    const db = new BetterSqliteDatabase();
    const store = new SqliteFoodStore(db);
    await store.add({ name: 'oats', macros: { protein: 1, carbohydrate: 2, fat: 3 } });
    const [food] = await store.list();
    if (food === undefined) throw new Error('The food was not kept');
    await new SqliteEntryStore(db).add(weighedEntry(food, 80, '2026-11-24'));

    // When it is deleted past the store
    const deleting = db.runAsync('DELETE FROM foods WHERE id = ?', [food.id]);

    // Then the table refuses it
    await expect(deleting).rejects.toThrow('FOREIGN KEY');
  });

  it('retires a food never logged the same way, kept in the store with its name, Macros and barcode', async () => {
    // Given a food with a barcode and no entries
    const db = new BetterSqliteDatabase();
    const store = new SqliteFoodStore(db);
    await store.add({
      name: 'oats',
      macros: { protein: 1, carbohydrate: 2, fat: 3 },
      barcode: '5701234567890',
    });

    // When it is deleted
    await store.delete(1);

    // Then it is listed no more, and its row is kept, Retired
    expect(await store.list()).toEqual([]);
    expect(
      await db.getAllAsync(
        'SELECT name, protein, carbohydrate, fat, barcode, retired FROM foods',
        [],
      ),
    ).toEqual([
      { name: 'oats', protein: 1, carbohydrate: 2, fat: 3, barcode: '5701234567890', retired: 1 },
    ]);
  });

  it('keeps nothing of a food the domain refuses', async () => {
    // Given an empty store
    const store = new SqliteFoodStore(new BetterSqliteDatabase());

    // When a food with a negative macro is added
    const adding = store.add({ name: 'Oats', macros: { protein: -1, carbohydrate: 0, fat: 0 } });

    // Then it is refused, and the store is still empty
    await expect(adding).rejects.toThrow('protein must be 0 or more');
    expect(await store.list()).toEqual([]);
  });

  it('lists the foods once the database can be opened, after a time it could not', async () => {
    // Given a database that failed to open the first time it was read
    const db = new BetterSqliteDatabase();
    jest.spyOn(db, 'execAsync').mockRejectedValueOnce(new Error('disk I/O error'));
    const store = new SqliteFoodStore(db);
    await expect(store.list()).rejects.toThrow('disk I/O error');

    // When the foods are listed again
    const foods = await store.list();

    // Then they are read
    expect(foods).toEqual([]);
  });

  it('never uses an id again after the food that had it is gone', async () => {
    // Given the newest of two foods deleted
    const db = new BetterSqliteDatabase();
    const store = new SqliteFoodStore(db);
    const macros = { protein: 1, carbohydrate: 2, fat: 3 };
    await store.add({ name: 'Apple', macros });
    await store.add({ name: 'Banana', macros });
    await db.runAsync('DELETE FROM foods WHERE name = ?', ['Banana']);

    // When another is added
    await store.add({ name: 'Cherry', macros });

    // Then it has an id of its own
    expect((await store.list()).map(({ id }) => id)).toEqual([1, 3]);
  });

  it('keeps a food with the tags it was added with, each made a Tag', async () => {
    // Given a food added with two tag names, neither yet a Tag
    const store = new SqliteFoodStore(new BetterSqliteDatabase());
    const macros = { protein: 10, carbohydrate: 4, fat: 0 };
    await store.add({ name: 'Skyr', macros }, ['High protein', 'Breakfast']);

    // When the foods are listed
    const [skyr] = await store.list();

    // Then it carries both, in alphabetical order
    expect(skyr?.tags?.map(({ name }) => name)).toEqual(['Breakfast', 'High protein']);
  });

  it('takes a name a Tag has in another case for that Tag, spelt as it was first', async () => {
    // Given Breakfast made a Tag by one food
    const store = new SqliteFoodStore(new BetterSqliteDatabase());
    const macros = { protein: 10, carbohydrate: 4, fat: 0 };
    await store.add({ name: 'Skyr', macros }, ['Breakfast']);

    // When another food is added with breakfast, in lower case
    await store.add({ name: 'Oats', macros }, ['breakfast']);

    // Then both carry the one Tag, Breakfast
    const foods = await store.list();
    expect(foods.map(({ tags }) => tags)).toEqual([
      [{ id: 1, name: 'Breakfast' }],
      [{ id: 1, name: 'Breakfast' }],
    ]);
  });

  it('keeps a deleted food’s Tags for the next food that names them', async () => {
    // Given the one food carrying Breakfast deleted
    const store = new SqliteFoodStore(new BetterSqliteDatabase());
    const macros = { protein: 10, carbohydrate: 4, fat: 0 };
    await store.add({ name: 'Skyr', macros }, ['Breakfast']);
    await store.delete(1);

    // When another food is added with breakfast
    await store.add({ name: 'Oats', macros }, ['breakfast']);

    // Then Breakfast is the Tag it was, carried by the one food left
    const foods = await store.list();
    expect(foods.map(({ name, tags }) => [name, tags])).toEqual([
      ['Oats', [{ id: 1, name: 'Breakfast' }]],
    ]);
  });

  it.each([
    [
      'foods',
      "CREATE TRIGGER refuse BEFORE INSERT ON foods BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
    [
      'tags',
      "CREATE TRIGGER refuse BEFORE INSERT ON tags BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
    [
      'food_tags',
      "CREATE TRIGGER refuse BEFORE INSERT ON food_tags BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
  ])(
    'keeps nothing of a food and its Tags when %s refuses a row, rejecting with its fault',
    async (_table, refusal) => {
      // Given a table that refuses a new row
      const db = new BetterSqliteDatabase();
      const store = new SqliteFoodStore(db);
      await store.list();
      await db.execAsync(refusal);

      // When a food is added with a new Tag
      const adding = store.add({ name: 'Skyr', macros: { protein: 10, carbohydrate: 4, fat: 0 } }, [
        'Breakfast',
      ]);

      // Then it fails with that fault, and neither the food, nor the Tag, nor the link is kept
      await expect(adding).rejects.toThrow('refused');
      await db.execAsync('DROP TRIGGER refuse');
      expect(await store.list()).toEqual([]);
      expect(await db.getAllAsync('SELECT * FROM tags', [])).toEqual([]);
      expect(await db.getAllAsync('SELECT * FROM food_tags', [])).toEqual([]);
    },
  );

  it('adds a food after one that failed, and two added at once each keep their own Tags', async () => {
    // Given a food that failed on a refused link, and the refusal since dropped
    const db = new BetterSqliteDatabase();
    const store = new SqliteFoodStore(db);
    const macros = { protein: 10, carbohydrate: 4, fat: 0 };
    await store.list();
    await db.execAsync(
      "CREATE TRIGGER refuse BEFORE INSERT ON food_tags BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    );
    await store.add({ name: 'Lost', macros }, ['Lunch']).catch(() => {});
    await db.execAsync('DROP TRIGGER refuse');

    // When two foods are added at once, each with a Tag of its own
    await Promise.all([
      store.add({ name: 'Skyr', macros }, ['Breakfast']),
      store.add({ name: 'Soup', macros }, ['Dinner']),
    ]);

    // Then both are kept, each carrying its own Tag and no other
    const foods = await store.list();
    expect(foods.map(({ name, tags }) => [name, tags?.map((tag) => tag.name)])).toEqual([
      ['Skyr', ['Breakfast']],
      ['Soup', ['Dinner']],
    ]);
  });

  it('gives back the barcode a food was added with', async () => {
    // Given Skyr added with the barcode scanned from its pot, and the store opened again
    const db = new BetterSqliteDatabase();
    await new SqliteFoodStore(db).add({
      name: 'Skyr',
      macros: { protein: 11, carbohydrate: 4, fat: 0.2 },
      barcode: '5711953068881',
    });

    // When the foods are listed
    const [skyr] = await new SqliteFoodStore(db).list();

    // Then it carries that barcode
    expect(skyr?.barcode).toBe('5711953068881');
  });

  it('refuses a second food with a barcode a food already carries, and keeps nothing of it', async () => {
    // Given Skyr kept with its barcode
    const db = new BetterSqliteDatabase();
    const store = new SqliteFoodStore(db);
    const macros = { protein: 11, carbohydrate: 4, fat: 0.2 };
    await store.add({ name: 'Skyr', macros, barcode: '5711953068881' });

    // When another food is added with the same barcode and a Tag
    const second = store.add({ name: 'Skyr again', macros, barcode: '5711953068881' }, ['Lunch']);

    // Then the add rejects, and only Skyr is kept, with no Tag made
    await expect(second).rejects.toThrow();
    expect((await store.list()).map(({ name }) => name)).toEqual(['Skyr']);
    expect(await db.getAllAsync('SELECT * FROM tags', [])).toEqual([]);
  });

  it('keeps any number of foods that carry no barcode, each without one', async () => {
    // Given two foods added with no barcode, and one with
    const store = new SqliteFoodStore(new BetterSqliteDatabase());
    const macros = { protein: 11, carbohydrate: 4, fat: 0.2 };
    await store.add({ name: 'Oats', macros });
    await store.add({ name: 'Rice', macros });
    await store.add({ name: 'Skyr', macros, barcode: '5711953068881' });

    // When the foods are listed
    const foods = await store.list();

    // Then all three are kept, the two typed by hand with no barcode
    expect(foods.map(({ name, barcode }) => [name, barcode])).toEqual([
      ['Oats', undefined],
      ['Rice', undefined],
      ['Skyr', '5711953068881'],
    ]);
  });

  it('finds the food that carries a barcode', async () => {
    // Given Skyr kept with its barcode and a Tag, and Milk with another
    const store = new SqliteFoodStore(new BetterSqliteDatabase());
    const macros = { protein: 11, carbohydrate: 4, fat: 0.2 };
    await store.add({ name: 'Skyr', macros, barcode: '5711953068881' }, ['Breakfast']);
    await store.add({ name: 'Milk', macros, barcode: '4006381333931' });

    // When Skyr's barcode is looked for
    const found = await store.findByBarcode('5711953068881');

    // Then Skyr is found, with its barcode and its Tag
    expect(found).toEqual({
      id: 1,
      name: 'Skyr',
      macros,
      barcode: '5711953068881',
      tags: [{ id: 1, name: 'Breakfast' }],
    });
  });

  it('finds no food for a barcode none carries, nor a food that carries none', async () => {
    // Given Oats kept with no barcode, and Skyr with its own
    const store = new SqliteFoodStore(new BetterSqliteDatabase());
    const macros = { protein: 11, carbohydrate: 4, fat: 0.2 };
    await store.add({ name: 'Oats', macros });
    await store.add({ name: 'Skyr', macros, barcode: '5711953068881' });

    // When a barcode no food carries is looked for
    const found = await store.findByBarcode('4006381333931');

    // Then no food is found, Oats with no barcode included
    expect(found).toBeUndefined();
  });

  it('keeps a food listed when its retiring is refused, rejecting with the fault', async () => {
    // Given Skyr kept, and the foods table refusing a change
    const db = new BetterSqliteDatabase();
    const store = new SqliteFoodStore(db);
    await store.add({ name: 'Skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } });
    await db.execAsync(
      "CREATE TRIGGER refuse BEFORE UPDATE ON foods BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    );

    // When it is deleted
    const deleting = store.delete(1);

    // Then the delete fails with that fault, and Skyr is still listed
    await expect(deleting).rejects.toThrow('refused');
    expect((await store.list()).map(({ name }) => name)).toEqual(['Skyr']);
  });

  it('finds no Retired Food by its barcode', async () => {
    // Given Skyr kept with its barcode, then deleted
    const store = new SqliteFoodStore(new BetterSqliteDatabase());
    await store.add({
      name: 'Skyr',
      macros: { protein: 11, carbohydrate: 4, fat: 0.2 },
      barcode: '5711953068881',
    });
    await store.delete(1);

    // When its barcode is looked for
    const found = await store.findByBarcode('5711953068881');

    // Then no food is found, so the Lookup asks Open Food Facts
    expect(found).toBeUndefined();
  });

  it('adds a food with a Retired Food’s barcode, and finds the new one by it', async () => {
    // Given Skyr kept with its barcode, then deleted
    const store = new SqliteFoodStore(new BetterSqliteDatabase());
    const macros = { protein: 11, carbohydrate: 4, fat: 0.2 };
    await store.add({ name: 'Skyr', macros, barcode: '5711953068881' });
    await store.delete(1);

    // When the product is added again with the same barcode
    await store.add({ name: 'Skyr natural', macros, barcode: '5711953068881' });

    // Then the new Food is the one the barcode finds
    expect((await store.findByBarcode('5711953068881'))?.name).toBe('Skyr natural');
  });

  it('keeps every Food and Entry of a database made before a Food could be retired', async () => {
    // Given a phone's database as it was made before, holding a food and an entry of it
    const db = await madeBeforeRetired();

    // When the foods and that day's entries are read
    const foods = await new SqliteFoodStore(db).list();
    const entries = await new SqliteEntryStore(db).listOn('2026-12-01');

    // Then both are kept as they were
    expect(foods.map(({ name, barcode }) => [name, barcode])).toEqual([['Skyr', '5711953068881']]);
    expect(entries).toEqual([
      expect.objectContaining({ name: 'Skyr', grams: 150, calories: 99.3 }),
    ]);
  });

  it('keeps a database made before as it was when its migration fails part way, rejecting with the fault', async () => {
    // Given a database made before, with no barcode index and two foods that share a barcode
    const db = new BetterSqliteDatabase();
    await db.execAsync(`
      CREATE TABLE foods (
        id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, protein REAL NOT NULL,
        carbohydrate REAL NOT NULL, fat REAL NOT NULL, fibre REAL, alcohol REAL, barcode TEXT
      );
      INSERT INTO foods (name, protein, carbohydrate, fat, barcode) VALUES ('Skyr', 11, 4, 0.2, '5711953068881');
      INSERT INTO foods (name, protein, carbohydrate, fat, barcode) VALUES ('Skyr again', 11, 4, 0.2, '5711953068881');
    `);

    // When the foods are read, and the barcode's index cannot be made
    const reading = new SqliteFoodStore(db).list();

    // Then the read fails with that fault, and the foods table has no column added
    await expect(reading).rejects.toThrow('UNIQUE constraint failed');
    const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(foods)', []);
    expect(columns.map(({ name }) => name)).not.toContain('retired');
  });

  it('reads a new database from two calls made at once, as a page opening makes them', async () => {
    // Given a database nothing has read yet
    const db = new BetterSqliteDatabase();
    const store = new SqliteFoodStore(db);

    // When two reads are made at once
    const reading = Promise.all([store.list(), new SqliteEntryStore(db).listOn('2026-12-01')]);

    // Then both are read, empty
    await expect(reading).resolves.toEqual([[], []]);
  });

  it('frees a Retired Food’s barcode in a database made before a Food could be retired', async () => {
    // Given Skyr, in a database made before, deleted
    const store = new SqliteFoodStore(await madeBeforeRetired());
    await store.delete(1);

    // When the product is added again with Skyr's barcode
    await store.add({
      name: 'Skyr natural',
      macros: { protein: 11, carbohydrate: 4, fat: 0.2 },
      barcode: '5711953068881',
    });

    // Then the new Food is the one the barcode finds
    expect((await store.findByBarcode('5711953068881'))?.name).toBe('Skyr natural');
  });

  it('rewrites a food’s name and Macros, and keeps its barcode and its id', async () => {
    // Given Skyr kept with its barcode, a fibre and no alcohol
    const store = new SqliteFoodStore(new BetterSqliteDatabase());
    await store.add({
      name: 'Skyr',
      macros: { protein: 11, carbohydrate: 4, fat: 0.2, fibre: 1 },
      barcode: '5711953068881',
    });

    // When it is updated with a new name, other figures and no fibre
    await store.update(1, {
      name: 'Skyr natural',
      macros: { protein: 10.5, carbohydrate: 3.9, fat: 0 },
    });

    // Then it is the same Food, under the new name with the new figures, a zero fat still 0, its fibre Not stated and its barcode kept
    expect(await store.list()).toEqual([
      {
        id: 1,
        name: 'Skyr natural',
        macros: {
          protein: 10.5,
          carbohydrate: 3.9,
          fat: 0,
          fibre: undefined,
          alcohol: undefined,
        },
        barcode: '5711953068881',
        tags: [],
      },
    ]);
  });

  it('keeps a Food’s link to its Common food through a rename and a correction', async () => {
    // Given Broccoli made from the Common food F001905
    const store = new SqliteFoodStore(new BetterSqliteDatabase());
    await store.add({
      name: 'Broccoli',
      macros: { protein: 3.9, carbohydrate: 2.2, fat: 0.4, fibre: 3.6 },
      commonKey: 'F001905',
    });

    // When it is renamed Broccoli (Coles) and its protein corrected, as Foods' edit saves it, naming no link
    await store.update(1, {
      name: 'Broccoli (Coles)',
      macros: { protein: 20, carbohydrate: 2.2, fat: 0.4, fibre: 3.6 },
    });

    // Then it keeps its link to F001905
    expect(await store.list()).toMatchObject([{ name: 'Broccoli (Coles)', commonKey: 'F001905' }]);
  });

  it('replaces a food’s Tags with the names given, making a new one and taking a Tag in another case for that Tag', async () => {
    // Given Skyr tagged Breakfast and Snack
    const store = new SqliteFoodStore(new BetterSqliteDatabase());
    const macros = { protein: 11, carbohydrate: 4, fat: 0.2 };
    await store.add({ name: 'Skyr', macros }, ['Breakfast', 'Snack']);

    // When it is updated with breakfast in another case and a new Tag, and Snack left out
    await store.update(1, { name: 'Skyr', macros }, ['breakfast', 'Protein']);

    // Then it carries Breakfast as it was first spelt, which is the Tag it was, and the new Protein; Snack is left off
    const [skyr] = await store.list();
    expect(skyr?.tags?.map(({ name }) => name)).toEqual(['Breakfast', 'Protein']);
    expect(skyr?.tags?.[0]?.id).toBe(1);
  });

  it.each([
    ['a food that is not there', 99],
    ['a Retired Food', 1],
  ])('refuses to update %s, changing nothing', async (_what, id) => {
    // Given Skyr deleted, so Retired, and Oats kept
    const store = new SqliteFoodStore(new BetterSqliteDatabase());
    const macros = { protein: 11, carbohydrate: 4, fat: 0.2 };
    await store.add({ name: 'Skyr', macros }, ['Breakfast']);
    await store.add({ name: 'Oats', macros });
    await store.delete(1);

    // When it is updated
    const updating = store.update(id, { name: 'Changed', macros }, ['Lunch']);

    // Then it is refused, and Oats is as it was, with no Tag made
    await expect(updating).rejects.toThrow('is not kept');
    expect((await store.list()).map(({ name }) => name)).toEqual(['Oats']);
  });

  it('keeps one of two updates made at once to a food, never the Tags of both', async () => {
    // Given Skyr tagged Breakfast
    const store = new SqliteFoodStore(new BetterSqliteDatabase());
    const macros = { protein: 11, carbohydrate: 4, fat: 0.2 };
    await store.add({ name: 'Skyr', macros }, ['Breakfast']);

    // When it is updated at once to Lunch and to Snack
    await Promise.all([
      store.update(1, { name: 'Skyr', macros }, ['Lunch']),
      store.update(1, { name: 'Skyr', macros }, ['Snack']),
    ]);

    // Then it carries the Tags of the second alone, which ran after the first
    const [skyr] = await store.list();
    expect(skyr?.tags?.map(({ name }) => name)).toEqual(['Snack']);
  });

  it.each([
    [
      'foods',
      "CREATE TRIGGER refuse BEFORE UPDATE ON foods BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
    [
      'tags',
      "CREATE TRIGGER refuse BEFORE INSERT ON tags BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
    [
      'food_tags',
      "CREATE TRIGGER refuse BEFORE INSERT ON food_tags BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
    [
      'food_tags (the links taken off)',
      "CREATE TRIGGER refuse BEFORE DELETE ON food_tags BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
  ])(
    'keeps a food as it was when %s refuses a change in its update, rejecting with the fault',
    async (_table, refusal) => {
      // Given Skyr tagged Breakfast, and a table that refuses a change
      const db = new BetterSqliteDatabase();
      const store = new SqliteFoodStore(db);
      const macros = { protein: 11, carbohydrate: 4, fat: 0.2 };
      await store.add({ name: 'Skyr', macros }, ['Breakfast']);
      await db.execAsync(refusal);

      // When it is updated with a new name and a new Tag
      const updating = store.update(1, { name: 'Skyr natural', macros }, ['Protein']);

      // Then it fails with that fault, and Skyr keeps its name and its Tag, with no Tag made
      await expect(updating).rejects.toThrow('refused');
      await db.execAsync('DROP TRIGGER refuse');
      const [skyr] = await store.list();
      expect([skyr?.name, skyr?.tags?.map(({ name }) => name)]).toEqual(['Skyr', ['Breakfast']]);
      expect(await db.getAllAsync('SELECT name FROM tags', [])).toEqual([{ name: 'Breakfast' }]);
    },
  );

  it('rewrites a food’s fibre and alcohol when they are stated, a 0 included, and clears them when they are not', async () => {
    // Given Skyr with no fibre or alcohol, and then updated with a fibre of 2 and 0 alcohol
    const store = new SqliteFoodStore(new BetterSqliteDatabase());
    await store.add({ name: 'Skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } });
    await store.update(1, {
      name: 'Skyr',
      macros: { protein: 11, carbohydrate: 4, fat: 0.2, fibre: 2, alcohol: 0 },
    });
    const stated = (await store.list())[0]?.macros;

    // When it is updated again with neither stated
    await store.update(1, { name: 'Skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } });
    const cleared = (await store.list())[0]?.macros;

    // Then the first had fibre 2 and a known 0 alcohol, and the second has neither
    expect(stated).toMatchObject({ fibre: 2, alcohol: 0 });
    expect(cleared?.fibre).toBeUndefined();
    expect(cleared?.alcohol).toBeUndefined();
  });

  it('rewrites a food’s alcohol to the grams it is given, past 0', async () => {
    // Given Skyr with no alcohol
    const store = new SqliteFoodStore(new BetterSqliteDatabase());
    const macros = { protein: 11, carbohydrate: 4, fat: 0.2 };
    await store.add({ name: 'Skyr', macros });

    // When it is updated with 3 g alcohol
    await store.update(1, { name: 'Skyr', macros: { ...macros, alcohol: 3 } });

    // Then it has 3 g
    expect((await store.list())[0]?.macros.alcohol).toBe(3);
  });
});
