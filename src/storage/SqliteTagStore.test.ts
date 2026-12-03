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
});
