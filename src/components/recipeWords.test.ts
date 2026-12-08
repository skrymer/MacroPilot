import { ingredientCount, recipeCounts, recipeWords } from './recipeWords';

const NBSP = String.fromCharCode(0xa0);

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

describe('recipeCounts', () => {
  it('says how many Ingredients, the raw grams and what it makes', () => {
    // Given five Ingredients of 1,865 g raw, cooked to 1,520 g
    // When its counts are said
    const said = recipeCounts(5, 1865, 1520);

    // Then they are in that order
    expect(said).toBe(`5 ingredients · 1,865${NBSP}g raw · makes 1,520${NBSP}g`);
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

  it('says a weighed Recipe by what it makes, as its line and as it is read out', () => {
    // Given Chilli of five Ingredients, weighed at 1,520 g cooked
    // When its words are made
    const words = recipeWords('Chilli', 5, 1520);

    // Then both say what it makes in place of Not weighed yet
    expect(words).toEqual({
      detail: `Recipe · 5 ingredients · makes 1,520${NBSP}g`,
      spoken: 'Chilli, Recipe, 5 ingredients, makes 1520 grams',
    });
  });
});
