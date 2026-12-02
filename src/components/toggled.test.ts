import { toggled } from './toggled';

describe('toggled', () => {
  it.each([
    [['Breakfast', 'Lunch'], 'Breakfast', ['Lunch']],
    [['Lunch'], 'Breakfast', ['Lunch', 'Breakfast']],
  ])('turns %j with %j to %j', (names, name, after) => {
    // Given the names that are on
    const on = names;

    // When one is toggled
    const turned = toggled(on, name);

    // Then it is taken out when it was on, and added when it was not, the others kept
    expect(turned).toEqual(after);
  });
});
