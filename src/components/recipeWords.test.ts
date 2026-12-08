import { ingredientCount, recipeWords } from './recipeWords';

describe('ingredientCount', () => {
  it.each([
    [0, '0 ingredients'],
    [1, '1 ingredient'],
    [2, '2 ingredients'],
    [12, '12 ingredients'],
  ])('says %i as %s', (count, words) => {
    // Given a Recipe with that many Ingredients
    // When they are counted in words
    const said = ingredientCount(count);

    // Then it is one ingredient and otherwise ingredients
    expect(said).toBe(words);
  });
});

describe('recipeWords', () => {
  it('says a Recipe Not weighed yet as its line and as it is read out, the same words', () => {
    // Given Chilli of five Ingredients
    // When its words are made
    const words = recipeWords('Chilli', 5);

    // Then the line and the reading agree
    expect(words).toEqual({
      detail: 'Recipe · 5 ingredients · Not weighed yet',
      spoken: 'Chilli, Recipe, 5 ingredients, Not weighed yet',
    });
  });
});
