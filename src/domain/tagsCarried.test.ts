import { tagsCarried } from './tag';

const food = (id: number, tags: { id: number; name: string }[]) => ({
  id,
  name: `food ${id}`,
  macros: { protein: 0, carbohydrate: 0, fat: 0 },
  tags,
});

describe('tagsCarried', () => {
  it('gives each Tag the foods carry once, alphabetically', () => {
    // Given two foods sharing Breakfast, one also carrying Dinner
    const breakfast = { id: 1, name: 'Breakfast' };
    const dinner = { id: 2, name: 'Dinner' };
    const foods = [food(1, [dinner, breakfast]), food(2, [breakfast])];

    // When the Tags they carry are given
    const tags = tagsCarried(foods);

    // Then each is there once, in alphabetical order
    expect(tags).toEqual([breakfast, dinner]);
  });

  it('counts a food read without its Tags as carrying none', () => {
    // Given a food with Breakfast and one read with no Tags at all
    const breakfast = { id: 1, name: 'Breakfast' };
    const bare = {
      id: 2,
      name: 'oats',
      macros: { protein: 0, carbohydrate: 0, fat: 0 },
      tags: undefined,
    };

    // When the Tags they carry are given
    const tags = tagsCarried([food(1, [breakfast]), bare]);

    // Then Breakfast alone
    expect(tags).toEqual([breakfast]);
  });
});
