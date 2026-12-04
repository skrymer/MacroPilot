import { BetterSqliteDatabase } from './BetterSqliteDatabase';
import { SqliteFoodStore } from './SqliteFoodStore';
import { SqliteTagStore } from './SqliteTagStore';

const MACROS = { protein: 11, carbohydrate: 4, fat: 0.2 };

describe('SqliteTagStore', () => {
  it('lists each Tag with how many foods carry it, alphabetically, a Tag on none at 0', async () => {
    // Given Skyr and oats carrying Breakfast, oats carrying Snack too, and Snack's only food since
    // given up for Lunch on a food that is deleted
    const db = new BetterSqliteDatabase();
    const foods = new SqliteFoodStore(db);
    await foods.add({ name: 'skyr', macros: MACROS }, ['Breakfast']);
    await foods.add({ name: 'oats', macros: MACROS }, ['Breakfast', 'Snack']);
    await foods.add({ name: 'cake', macros: MACROS }, ['Lunch']);
    await foods.delete((await foods.list()).find(({ name }) => name === 'cake')!.id);

    // When the Tags are listed
    const tags = await new SqliteTagStore(db).list();

    // Then each has its count, Lunch at 0
    expect(tags.map(({ name, foods: count }) => [name, count])).toEqual([
      ['Breakfast', 2],
      ['Lunch', 0],
      ['Snack', 1],
    ]);
  });

  it('adds a Tag by a name another holds in another case by giving back that Tag', async () => {
    // Given Skyr carrying Breakfast
    const db = new BetterSqliteDatabase();
    await new SqliteFoodStore(db).add({ name: 'skyr', macros: MACROS }, ['Breakfast']);
    const store = new SqliteTagStore(db);
    const [breakfast] = await store.list();

    // When " breakfast " is added
    const added = await store.add(' breakfast ');

    // Then it is Breakfast, and there is still one Tag
    expect(added).toEqual({ id: breakfast!.id, name: 'Breakfast' });
    expect(await store.list()).toHaveLength(1);
  });

  it('renames a Tag, its own name re-cased included, on every food that carries it', async () => {
    // Given Skyr carrying Breakfast
    const db = new BetterSqliteDatabase();
    const foods = new SqliteFoodStore(db);
    await foods.add({ name: 'skyr', macros: MACROS }, ['Breakfast']);
    const store = new SqliteTagStore(db);
    const [breakfast] = await store.list();

    // When it is renamed BREAKFAST
    await store.rename(breakfast!.id, 'BREAKFAST');

    // Then the one Tag reads BREAKFAST, on Skyr too
    expect(await store.list()).toEqual([{ id: breakfast!.id, name: 'BREAKFAST', foods: 1 }]);
    expect((await foods.list())[0]!.tags).toEqual([{ id: breakfast!.id, name: 'BREAKFAST' }]);
  });

  it('merges a Tag renamed to another’s name into it, a food carrying both carrying it once', async () => {
    // Given Breakfast on Skyr and oats, and Dinner on oats and pasta
    const db = new BetterSqliteDatabase();
    const foods = new SqliteFoodStore(db);
    await foods.add({ name: 'skyr', macros: MACROS }, ['Breakfast']);
    await foods.add({ name: 'oats', macros: MACROS }, ['Breakfast', 'Dinner']);
    await foods.add({ name: 'pasta', macros: MACROS }, ['Dinner']);
    const store = new SqliteTagStore(db);
    const breakfast = (await store.list()).find(({ name }) => name === 'Breakfast')!;

    // When Breakfast is renamed "dinner"
    await store.rename(breakfast.id, 'dinner');

    // Then Dinner alone is left, keeping its spelling, on all three foods, oats carrying it once
    expect((await store.list()).map(({ name, foods: count }) => [name, count])).toEqual([
      ['Dinner', 3],
    ]);
    const oats = (await foods.list()).find(({ name }) => name === 'oats')!;
    expect(oats.tags?.map(({ name }) => name)).toEqual(['Dinner']);
  });

  it.each([
    [
      'food_tags',
      "CREATE TRIGGER refuse BEFORE INSERT ON food_tags BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
    [
      'tags',
      "CREATE TRIGGER refuse BEFORE DELETE ON tags BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
  ])(
    'keeps both Tags as they were when %s refuses the merge, rejecting with its fault',
    async (_table, refusal) => {
      // Given Breakfast on Skyr and Dinner on pasta, and a table that refuses the merge's write
      const db = new BetterSqliteDatabase();
      const foods = new SqliteFoodStore(db);
      await foods.add({ name: 'skyr', macros: MACROS }, ['Breakfast']);
      await foods.add({ name: 'pasta', macros: MACROS }, ['Dinner']);
      const store = new SqliteTagStore(db);
      const breakfast = (await store.list()).find(({ name }) => name === 'Breakfast')!;
      await db.execAsync(refusal);

      // When Breakfast is merged into Dinner
      const merging = store.rename(breakfast.id, 'Dinner');

      // Then it fails with that fault, and both Tags stand on their own foods
      await expect(merging).rejects.toThrow('refused');
      await db.execAsync('DROP TRIGGER refuse');
      expect((await store.list()).map(({ name, foods: count }) => [name, count])).toEqual([
        ['Breakfast', 1],
        ['Dinner', 1],
      ]);
    },
  );

  it('merges after a merge that failed, and two merges at once each land', async () => {
    // Given Breakfast, Brunch, Dinner and Supper each on a food, and a merge that failed on a refused
    // link, the refusal since dropped
    const db = new BetterSqliteDatabase();
    const foods = new SqliteFoodStore(db);
    for (const tag of ['Breakfast', 'Brunch', 'Dinner', 'Supper']) {
      await foods.add({ name: tag.toLowerCase(), macros: MACROS }, [tag]);
    }
    const store = new SqliteTagStore(db);
    const id = async (name: string) => (await store.list()).find((tag) => tag.name === name)!.id;
    await db.execAsync(
      "CREATE TRIGGER refuse BEFORE INSERT ON food_tags BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    );
    await store.rename(await id('Supper'), 'Dinner').catch(() => {});
    await db.execAsync('DROP TRIGGER refuse');

    // When Brunch merges into Breakfast and Supper into Dinner, at once
    const [brunch, supper] = [await id('Brunch'), await id('Supper')];
    await Promise.all([store.rename(brunch, 'breakfast'), store.rename(supper, 'dinner')]);

    // Then Breakfast and Dinner are left, each on two foods
    expect((await store.list()).map(({ name, foods: count }) => [name, count])).toEqual([
      ['Breakfast', 2],
      ['Dinner', 2],
    ]);
  });

  it('deletes a Tag off its foods, and keeps every food', async () => {
    // Given Skyr and oats carrying Breakfast, oats carrying Snack too
    const db = new BetterSqliteDatabase();
    const foods = new SqliteFoodStore(db);
    await foods.add({ name: 'skyr', macros: MACROS }, ['Breakfast']);
    await foods.add({ name: 'oats', macros: MACROS }, ['Breakfast', 'Snack']);
    const store = new SqliteTagStore(db);
    const breakfast = (await store.list()).find(({ name }) => name === 'Breakfast')!;

    // When Breakfast is deleted
    await store.delete(breakfast.id);

    // Then Snack alone is left, and both foods stay, oats still carrying Snack
    expect((await store.list()).map(({ name }) => name)).toEqual(['Snack']);
    expect((await foods.list()).map(({ name, tags }) => [name, tags?.map((t) => t.name)])).toEqual([
      ['oats', ['Snack']],
      ['skyr', []],
    ]);
  });
});
