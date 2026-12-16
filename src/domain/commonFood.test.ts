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
});
