import { caloriesPer100g, type Food } from './food';
import {
  ingredient,
  ingredientCalories,
  isKept,
  isWeighable,
  isWeighed,
  rawTotal,
  recipeMoves,
  canWeigh,
  ingredientFood,
  lastCookedWeight,
  recipeStage,
  weighedBefore,
  weighedFoodIds,
  weighedMacros,
  withIngredient,
} from './recipe';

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

describe('weighedMacros', () => {
  /** The recipe prototype's chilli, each Food's Macros per 100 g. */
  const food = (id: number, name: string, macros: Food['macros']): Food => ({ id, name, macros });
  const CHILLI = [
    { food: food(1, 'Beef mince 5%', { protein: 21.4, carbohydrate: 0, fat: 5 }), grams: 500 },
    {
      food: food(2, 'Kidney beans', { protein: 7.6, carbohydrate: 12.7, fat: 0.6, fibre: 6.4 }),
      grams: 400,
    },
    {
      food: food(3, 'Chopped tomatoes', { protein: 1.1, carbohydrate: 3.5, fat: 0.2, fibre: 1 }),
      grams: 800,
    },
    {
      food: food(4, 'Brown onion', { protein: 1.1, carbohydrate: 7.6, fat: 0.1, fibre: 1.7 }),
      grams: 150,
    },
    { food: food(5, 'Olive oil', { protein: 0, carbohydrate: 0, fat: 100 }), grams: 15 },
  ];

  it('spreads the chilli’s Macros over its Cooked weight, its fibre summed from the three that state it', () => {
    // Given the chilli's five Ingredients, cooked to 1,520 g

    // When its Macros per 100 g are worked out
    const macros = weighedMacros(CHILLI, 1520);

    // Then each is the Ingredients' grams of it over 15.2 hundred grams, worked by hand, and no alcohol is stated
    expect(macros.protein).toBeCloseTo((107 + 30.4 + 8.8 + 1.65) / 15.2, 10);
    expect(macros.carbohydrate).toBeCloseTo((50.8 + 28 + 11.4) / 15.2, 10);
    expect(macros.fat).toBeCloseTo((25 + 2.4 + 1.6 + 0.15 + 15) / 15.2, 10);
    expect(macros.fibre).toBeCloseTo((25.6 + 8 + 2.55) / 15.2, 10);
    expect(macros.alcohol).toBeUndefined();
  });

  const oats = (fibre?: number): Food => ({
    id: 1,
    name: 'Oats',
    macros: { protein: 13, carbohydrate: 56, fat: 6, ...(fibre === undefined ? {} : { fibre }) },
  });

  it('gives the Recipes a correction moves, most first, then those Not weighed yet without figures, and none not holding it', () => {
    // Given oats (330 kcal per 100 g), and Big pot of 100 g of them weighed at 1000 g, Chilli of 100 g at 250 g, Bowl of skyr alone, and Porridge of oats Not weighed yet
    const skyr: Food = { id: 2, name: 'Skyr', macros: { protein: 11, carbohydrate: 4, fat: 0 } };
    const recipes = [
      {
        id: 1,
        name: 'Big pot',
        ingredients: [{ food: oats(), grams: 100 }],
        cookedGrams: 1000,
        foodId: 9,
      },
      {
        id: 2,
        name: 'Bowl',
        ingredients: [{ food: skyr, grams: 100 }],
        cookedGrams: 100,
        foodId: 10,
      },
      {
        id: 3,
        name: 'Chilli',
        ingredients: [{ food: oats(), grams: 100 }],
        cookedGrams: 250,
        foodId: 11,
      },
      { id: 4, name: 'Porridge', ingredients: [{ food: oats(), grams: 80 }] },
    ];

    // When the oats' protein is corrected to 26 g, so 382 kcal per 100 g (#395)
    const moves = recipeMoves(recipes, oats(), { protein: 26, carbohydrate: 56, fat: 6 });

    // Then Chilli moves 132 → 152.8, Big pot 33 → 38.2, and Porridge is listed with no figures; Bowl is not
    expect(
      moves.map(({ name, before, after }) => [name, before?.toFixed(1), after?.toFixed(1)]),
    ).toEqual([
      ['Chilli', '132.0', '152.8'],
      ['Big pot', '33.0', '38.2'],
      ['Porridge', undefined, undefined],
    ]);
  });

  it('works out a Recipe holding the Food among others, and puts the bigger move first, not the bigger figure', () => {
    // Given oats (330 kcal per 100 g) and skyr (60), Skyr bowl of 500 g of skyr and 10 g of oats weighed at 100 g (333 kcal per 100 g), and Oat pot of 100 g of oats weighed at 200 g (165)
    const skyr: Food = { id: 2, name: 'Skyr', macros: { protein: 11, carbohydrate: 4, fat: 0 } };
    const recipes = [
      {
        id: 1,
        name: 'Skyr bowl',
        ingredients: [
          { food: skyr, grams: 500 },
          { food: oats(), grams: 10 },
        ],
        cookedGrams: 100,
        foodId: 9,
      },
      {
        id: 2,
        name: 'Oat pot',
        ingredients: [{ food: oats(), grams: 100 }],
        cookedGrams: 200,
        foodId: 10,
      },
    ];

    // When the oats' protein is corrected to 26 g, so 382 kcal per 100 g (#395)
    const moves = recipeMoves(recipes, oats(), { protein: 26, carbohydrate: 56, fat: 6 });

    // Then Oat pot moves 165 → 191, first, and Skyr bowl 333 → 338.2, its skyr unchanged, after
    expect(
      moves.map(({ name, before, after }) => [name, before?.toFixed(1), after?.toFixed(1)]),
    ).toEqual([
      ['Oat pot', '165.0', '191.0'],
      ['Skyr bowl', '333.0', '338.2'],
    ]);
  });

  it('moves a Recipe when a Not stated fibre becomes a stated 0, and not while it stays Not stated', () => {
    // Given Chilli of 100 g of oats, their fibre Not stated, weighed at 250 g
    const recipes = [
      {
        id: 1,
        name: 'Chilli',
        ingredients: [{ food: oats(), grams: 100 }],
        cookedGrams: 250,
        foodId: 9,
      },
    ];

    // When the oats' fibre is given as 0, and when it is left Not stated (CONTEXT.md, Not stated, #395)
    const zero = recipeMoves(recipes, oats(), { protein: 13, carbohydrate: 56, fat: 6, fibre: 0 });
    const blank = recipeMoves(recipes, oats(), { protein: 13, carbohydrate: 56, fat: 6 });

    // Then a known 0 moves Chilli, and Not stated left so moves nothing
    expect([zero.map(({ name }) => name), blank]).toEqual([['Chilli'], []]);
  });

  it('gives no Recipe when the Macros are the ones the Food has, however they were typed', () => {
    // Given Chilli of 100 g of oats weighed at 250 g
    const recipes = [
      {
        id: 1,
        name: 'Chilli',
        ingredients: [{ food: oats(), grams: 100 }],
        cookedGrams: 250,
        foodId: 9,
      },
    ];

    // When the oats are "corrected" to the Macros they have (13 typed as 13.0, #395)
    const moves = recipeMoves(recipes, oats(), { protein: 13, carbohydrate: 56, fat: 6 });

    // Then nothing moves
    expect(moves).toEqual([]);
  });

  it.each([
    ['none states it', undefined, undefined],
    ['the one Ingredient states 0', 0, 0],
  ])('gives fibre as stated when %s', (_, stated, fibre) => {
    // Given 100 g of oats whose fibre is as stated, cooked to 200 g
    const ingredients = [{ food: oats(stated), grams: 100 }];

    // When its Macros per 100 g are worked out
    const macros = weighedMacros(ingredients, 200);

    // Then fibre is Not stated where none states it, and a known 0 where one states 0
    expect(macros.fibre).toBe(fibre);
  });

  it('is weighed once it has a Cooked weight and its Food, and Not weighed yet before', () => {
    // Given Chilli Not weighed yet, and Chilli weighed at 250 g cooked as Food 7
    const ingredients = [{ food: oats(undefined), grams: 100 }];
    const notYet = { id: 1, name: 'Chilli', ingredients };
    const weighed = { ...notYet, cookedGrams: 250, foodId: 7 };

    // When each is judged
    // Then only the second is weighed
    expect([isWeighed(notYet), isWeighed(weighed)]).toEqual([false, true]);
  });

  it('is Not weighed yet again once its grams change after weighing, keeping its Food and its last Cooked weight', () => {
    // Given Chilli weighed at 250 g as Food 7, whose grams then changed (#394)
    const ingredients = [{ food: oats(undefined), grams: 120 }];
    const changed = { id: 1, name: 'Chilli', ingredients, foodId: 7, lastCookedGrams: 250 };

    // When it is judged
    // Then it is Not weighed yet, and can be weighed again
    expect([isWeighed(changed), isWeighable(changed)]).toEqual([false, true]);
  });

  it('is weighed before once weighed, its grams changed since or not, and not while never weighed', () => {
    // Given Chilli never weighed, Chilli weighed at 250 g, and Chilli weighed and its grams changed since
    const ingredients = [{ food: oats(undefined), grams: 100 }];
    const never = { id: 1, name: 'Chilli', ingredients };
    const weighed = { ...never, cookedGrams: 250, foodId: 7 };
    const changed = { ...never, foodId: 7, lastCookedGrams: 250 };

    // When each is judged (#394: one weighed before is edited, not made new)
    // Then the last two were weighed before
    expect([weighedBefore(never), weighedBefore(weighed), weighedBefore(changed)]).toEqual([
      false,
      true,
      true,
    ]);
  });

  it('finds an Ingredient’s Food among those offered, or in its Recipe once Retired, and none elsewhere', () => {
    // Given Oats offered, and Chilli holding oats and skyr, Skyr Retired so offered nowhere
    const oatsFood = { ...oats(undefined), id: 1 };
    const skyr = { ...oats(undefined), id: 2, name: 'Skyr' };
    const chilli = {
      id: 1,
      name: 'Chilli',
      ingredients: [
        { food: { ...oatsFood, name: 'Oats as it went in' }, grams: 100 },
        { food: skyr, grams: 200 },
      ],
    };

    // When the oats, the skyr and a Food in neither are looked for (ADR 0018, #394)
    const found = [1, 2, 3].map((id) => ingredientFood([oatsFood], chilli, id)?.name);

    // Then the oats are the ones offered, the skyr the Recipe's, and the third none
    expect(found).toEqual([oatsFood.name, 'Skyr', undefined]);
  });

  it('is new until weighed, then weighed, then changed once its grams change since', () => {
    // Given Chilli never weighed, Chilli weighed at 250 g, and Chilli weighed and its grams changed since
    const ingredients = [{ food: oats(undefined), grams: 100 }];
    const never = { id: 1, name: 'Chilli', ingredients };
    const weighed = { ...never, cookedGrams: 250, foodId: 7 };
    const changed = { ...never, foodId: 7, lastCookedGrams: 250 };

    // When each is judged (#394: step 1 ends as each stage asks)
    // Then they are new, weighed and changed
    expect([recipeStage(never), recipeStage(weighed), recipeStage(changed)]).toEqual([
      'new',
      'weighed',
      'changed',
    ]);
  });

  it('can be weighed, now or again, with an Ingredient, weighed already or not, and not with none', () => {
    // Given Chilli Not weighed yet with oats, Chilli weighed at 250 g, and Chilli with no Ingredient left
    const ingredients = [{ food: oats(undefined), grams: 100 }];
    const notYet = { id: 1, name: 'Chilli', ingredients };
    const weighed = { ...notYet, cookedGrams: 250, foodId: 7 };
    const emptied = { id: 1, name: 'Chilli', ingredients: [] };

    // When each is judged (#394: Weigh it again weighs one weighed already)
    // Then the first two can be
    expect([canWeigh(notYet), canWeigh(weighed), canWeigh(emptied)]).toEqual([true, true, false]);
  });

  it('gives the last Cooked weight: the one it has, the one before its grams changed, or none if never weighed', () => {
    // Given Chilli weighed at 250 g, Chilli weighed at 250 g and its grams changed since, and Chilli never weighed
    const ingredients = [{ food: oats(undefined), grams: 100 }];
    const never = { id: 1, name: 'Chilli', ingredients };
    const weighed = { ...never, cookedGrams: 250, foodId: 7 };
    const changed = { ...never, foodId: 7, lastCookedGrams: 250 };

    // When each is asked for it (#394: Same as last time)
    // Then it is 250 g, 250 g, and none
    expect([lastCookedWeight(weighed), lastCookedWeight(changed), lastCookedWeight(never)]).toEqual(
      [250, 250, undefined],
    );
  });

  it('is weighable while Not weighed yet with an Ingredient, and not once weighed or with none left', () => {
    // Given Chilli Not weighed yet with oats, Chilli emptied of its Ingredients, and Chilli weighed
    const ingredients = [{ food: oats(undefined), grams: 100 }];
    const notYet = { id: 1, name: 'Chilli', ingredients };
    const emptied = { id: 1, name: 'Chilli', ingredients: [] };
    const weighed = { ...notYet, cookedGrams: 250, foodId: 7 };

    // When each is judged
    // Then only the first can be weighed
    expect([isWeighable(notYet), isWeighable(emptied), isWeighable(weighed)]).toEqual([
      true,
      false,
      false,
    ]);
  });

  it('gives the Foods weighed Recipes are, and none for one Not weighed yet', () => {
    // Given Chilli weighed as Food 7, Soup weighed as Food 9, and Porridge Not weighed yet
    const ingredients = [{ food: oats(undefined), grams: 100 }];
    const recipes = [
      { id: 1, name: 'Chilli', ingredients, cookedGrams: 250, foodId: 7 },
      { id: 2, name: 'Porridge', ingredients },
      { id: 3, name: 'Soup', ingredients, cookedGrams: 400, foodId: 9 },
    ];

    // When the Foods they are are gathered
    const foods = weighedFoodIds(recipes);

    // Then they are 7 and 9
    expect([...foods]).toEqual([7, 9]);
  });

  it('gives the Food of a Recipe whose grams changed since it was weighed, which is still no Ingredient', () => {
    // Given Chilli weighed as Food 7 and its grams changed since (#394)
    const ingredients = [{ food: oats(undefined), grams: 100 }];
    const recipes = [{ id: 1, name: 'Chilli', ingredients, foodId: 7, lastCookedGrams: 250 }];

    // When the Foods they are are gathered
    const foods = weighedFoodIds(recipes);

    // Then Food 7 is among them
    expect([...foods]).toEqual([7]);
  });

  it('keeps a Recipe’s Calories its Ingredients’, spread over its Cooked weight', () => {
    // Given beer bread: 400 g of flour and 330 g of beer (4.8% alcohol, fibre on the flour), cooked to 600 g
    const flour: Food = {
      id: 1,
      name: 'Flour',
      macros: { protein: 10, carbohydrate: 72, fat: 1.5, fibre: 3 },
    };
    const beer: Food = {
      id: 2,
      name: 'Beer',
      macros: { protein: 0.5, carbohydrate: 3.6, fat: 0, alcohol: 3.8 },
    };
    const ingredients = [
      { food: flour, grams: 400 },
      { food: beer, grams: 330 },
    ];

    // When its Macros per 100 g are worked out and its 600 g given their Calories
    const calories = (caloriesPer100g(weighedMacros(ingredients, 600)) * 600) / 100;

    // Then they are the Ingredients' Calories at the grams they went in
    expect(calories).toBeCloseTo(rawTotal(ingredients).calories, 10);
  });

  it('refuses to weigh a Recipe with no Ingredient, which has nothing to give', () => {
    // Given a Recipe whose last Ingredient was removed (#393)

    // When it is weighed at 250 g
    const weighing = () => weighedMacros([], 250);

    // Then it is refused, never figures of 0 g
    expect(weighing).toThrow('an Ingredient');
  });

  it.each([0, -0, -250, Number.NaN, Number.POSITIVE_INFINITY])(
    'refuses a Cooked weight of %s, which is not more than 0',
    (cooked) => {
      // Given the chilli's Ingredients

      // When it is weighed at that
      const weighing = () => weighedMacros(CHILLI, cooked);

      // Then it is refused, as an Ingredient's grams are
      expect(weighing).toThrow('more than 0');
    },
  );
});
