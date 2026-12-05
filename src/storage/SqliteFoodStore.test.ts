import { estimatedEntry, weighedEntry } from '@/domain/entry';

import { BetterSqliteDatabase } from './BetterSqliteDatabase';
import { SqliteEntryStore } from './SqliteEntryStore';
import { SqliteFoodStore } from './SqliteFoodStore';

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

  it('deletes one food for good, and never gives its id to another', async () => {
    // Given three foods of one name, on a database opened again after
    const db = new BetterSqliteDatabase();
    const store = new SqliteFoodStore(db);
    const macros = { protein: 1, carbohydrate: 2, fat: 3 };
    for (const name of ['oats', 'oats', 'oats']) await store.add({ name, macros });

    // When the last is deleted
    await store.delete(3);

    // Then it alone is gone, and a food added after has an id of its own
    const reopened = new SqliteFoodStore(db);
    await reopened.add({ name: 'oats', macros });
    expect((await reopened.list()).map(({ id }) => id)).toEqual([1, 2, 4]);
  });

  it('keeps a food that has an entry, on an engine that does not hold to its keys unasked', async () => {
    // Given a logged food, in a database that starts as a phone's does
    const db = new BetterSqliteDatabase();
    const store = new SqliteFoodStore(db);
    await store.add({ name: 'oats', macros: { protein: 1, carbohydrate: 2, fat: 3 } });
    const [food] = await store.list();
    if (food === undefined) throw new Error('The food was not kept');
    await new SqliteEntryStore(db).add(weighedEntry(food, 80, '2026-11-24'));
    await db.execAsync('PRAGMA foreign_keys = OFF');

    // When it is deleted
    const answer = await store.delete(food.id);

    // Then it is refused, and is there, as is its entry
    expect(answer).toBe('logged');
    expect(await store.list()).toHaveLength(1);
    expect(await new SqliteEntryStore(db).listOn('2026-11-24')).toHaveLength(1);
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

  it('says a food is kept because it is logged, until its only entry is deleted', async () => {
    // Given a logged food that was not deleted, for that reason
    const db = new BetterSqliteDatabase();
    const store = new SqliteFoodStore(db);
    const entries = new SqliteEntryStore(db);
    await store.add({ name: 'oats', macros: { protein: 1, carbohydrate: 2, fat: 3 } });
    const [food] = await store.list();
    if (food === undefined) throw new Error('The food was not kept');
    await entries.add(estimatedEntry({ label: 'oats', calories: 1 }, '2026-11-24'));
    await entries.add(weighedEntry(food, 80, '2026-11-24'));
    expect(await store.delete(food.id)).toBe('logged');
    await entries.delete(2);

    // When it is deleted again
    const answer = await store.delete(food.id);

    // Then it is gone
    expect(answer).toBe('deleted');
    expect(await store.list()).toEqual([]);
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

  it('keeps a deleted food’s Tags, and takes only its links', async () => {
    // Given the one food carrying Breakfast deleted
    const store = new SqliteFoodStore(new BetterSqliteDatabase());
    const macros = { protein: 10, carbohydrate: 4, fat: 0 };
    await store.add({ name: 'Skyr', macros }, ['Breakfast']);
    expect(await store.delete(1)).toBe('deleted');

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
});
