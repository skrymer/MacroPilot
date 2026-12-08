import { recipeForm } from './recipeForm';

describe('recipeForm', () => {
  it.each(['', '   '])('refuses %j: Enter a name for this recipe', (typed) => {
    // Given what was typed in the field
    const form = { name: typed };

    // When it is translated
    const translated = recipeForm.safeParse(form);

    // Then the field is told its fault
    expect(translated.error?.issues.map(({ message }) => message)).toEqual([
      'Enter a name for this recipe',
    ]);
  });
});
