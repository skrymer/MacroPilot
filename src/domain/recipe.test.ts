import { ingredient, ingredientCalories, isKept, rawTotal, withIngredient } from './recipe';

const OATS = { id: 1, name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } };
const SKYR = { id: 2, name: 'Skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } };

describe('isKept', () => {
  it.each([
    ['a name and one Ingredient', 'Chilli', [{ food: OATS, grams: 100 }], true],
    ['a name and no Ingredient', 'Chilli', [], false],
    ['one Ingredient and no name', '', [{ food: OATS, grams: 100 }], false],
    ['one Ingredient and a name of spaces', '   ', [{ food: OATS, grams: 100 }], false],
  ])('is %s: %s', (_what, name, ingredients, kept) => {
    // Given a Recipe so far
    // When it is asked whether it is kept
    const asked = isKept(name, ingredients);

    // Then it is, only with a name and an Ingredient
    expect(asked).toBe(kept);
  });
});

describe('ingredient', () => {
  it('keeps grams of more than 0 as they went in', () => {
    // Given oats
    // When 0.1 g and 250 g of them are made Ingredients
    const small = ingredient(OATS, 0.1);
    const large = ingredient(OATS, 250);

    // Then each keeps its food and its grams
    expect(small).toEqual({ food: OATS, grams: 0.1 });
    expect(large).toEqual({ food: OATS, grams: 250 });
  });

  it.each([0, -0, -5, Number.NaN, Number.POSITIVE_INFINITY])('refuses %s g', (grams) => {
    // Given oats
    // When they are made an Ingredient at that
    const making = () => ingredient(OATS, grams);

    // Then it is refused
    expect(making).toThrow('grams must be more than 0');
  });
});

describe('withIngredient', () => {
  it('puts a food already in the recipe in once, at the grams last given, where it was', () => {
    // Given oats at 100 g, then skyr at 200 g
    const first = withIngredient([], { food: OATS, grams: 100 });
    const both = withIngredient(first, { food: SKYR, grams: 200 });

    // When the oats are added again, at 150 g
    const again = withIngredient(both, { food: OATS, grams: 150 });

    // Then there are two lines, the oats first, at 150 g
    expect(again.map(({ food, grams }) => [food.name, grams])).toEqual([
      ['Oats', 150],
      ['Skyr', 200],
    ]);
  });
});

describe('ingredientCalories', () => {
  it('is the grams of the food at its calories per 100 g, unrounded', () => {
    // Given 123.4 g of skyr (61.8 kcal per 100 g)
    const line = { food: SKYR, grams: 123.4 };

    // When its calories are worked out
    const calories = ingredientCalories(line);

    // Then they are 61.8 × 1.234 kcal
    expect(calories).toBeCloseTo(76.2612, 10);
  });
});

describe('rawTotal', () => {
  it('adds the grams and the calories of each ingredient at the grams it went in', () => {
    // Given 100 g of oats (330 kcal per 100 g) and 200 g of skyr (61.8 kcal per 100 g)
    const ingredients = [
      { food: OATS, grams: 100 },
      { food: SKYR, grams: 200 },
    ];

    // When the raw total is worked out
    const total = rawTotal(ingredients);

    // Then it is 300 g and 330 + 123.6 kcal
    expect(total.grams).toBe(300);
    expect(total.calories).toBeCloseTo(453.6, 10);
  });
});
