import { tagPills } from './tagPills';

const TAGS = ['Breakfast', 'Dinner', 'High protein', 'Lunch', 'Snack', 'Sweet'];

describe('tagPills', () => {
  it('shows five tags whole', () => {
    // Given a food with five tags
    const tags = TAGS.slice(0, 5);

    // When its row's pills are given
    const pills = tagPills(tags);

    // Then all five are shown, and none more
    expect(pills).toEqual({ shown: tags, more: 0 });
  });

  it('shows four of six tags, and two more', () => {
    // Given a food with six tags
    const tags = TAGS;

    // When its row's pills are given
    const pills = tagPills(tags);

    // Then the first four are shown, and the other two counted
    expect(pills).toEqual({ shown: TAGS.slice(0, 4), more: 2 });
  });
});
