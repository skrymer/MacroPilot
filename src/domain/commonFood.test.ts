import { commonFoodOf } from './commonFood';

describe('commonFoodOf', () => {
  it('takes available carbohydrate as Carbohydrate and total dietary fibre as Fibre, with Alcohol not stated', () => {
    // Given the AFCD's row for broccoli
    const row = {
      key: 'F001905',
      name: 'Broccoli',
      protein: 4,
      availableCarbohydrate: 1.2,
      fat: 0.4,
      totalDietaryFibre: 3.5,
    };

    // When it is made a Common food
    const common = commonFoodOf(row);

    // Then its Macros are the AFCD's, and no Alcohol is stated
    expect(common).toEqual({
      key: 'F001905',
      name: 'Broccoli',
      macros: { protein: 4, carbohydrate: 1.2, fat: 0.4, fibre: 3.5 },
    });
  });

  it('leaves Fibre not stated where the AFCD gives none', () => {
    // Given a row with no total dietary fibre
    const row = {
      key: 'F000001',
      name: 'Squid',
      protein: 15.6,
      availableCarbohydrate: 0,
      fat: 1.3,
      totalDietaryFibre: null,
    };

    // When it is made a Common food
    const { macros } = commonFoodOf(row);

    // Then Fibre is not stated, which is not 0
    expect(macros).toEqual({ protein: 15.6, carbohydrate: 0, fat: 1.3 });
    expect('fibre' in macros).toBe(false);
  });
});
