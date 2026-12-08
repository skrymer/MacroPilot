import { render, screen } from '@testing-library/react-native';

import { RecipePreview } from './RecipePreview';

/** 100 g of oats: 13 g protein, 56 g carbohydrate, 6 g fat per 100 g, fibre not stated (330 kcal). */
const OATS = [
  {
    food: { id: 1, name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } },
    grams: 100,
  },
];

describe('RecipePreview', () => {
  it('says what 100 g of the dish holds once it has a Cooked weight', async () => {
    // Given 100 g of oats cooked to 250 g

    // When its preview is drawn
    await render(<RecipePreview ingredients={OATS} cookedGrams={250} />);

    // Then it says per 100 g: 132 kcal, 5 g protein, 22 g carbohydrate, 2 g fat, fibre not stated
    expect(screen.getByText('Per 100 g')).toBeOnTheScreen();
    expect(screen.getByText('132 kcal · 5 g protein')).toBeOnTheScreen();
    expect(screen.getByText('22 g carbohydrate · 2 g fat · fibre not stated')).toBeOnTheScreen();
  });

  it('says the fibre per 100 g where an Ingredient states it', async () => {
    // Given 100 g of oats stating 10 g fibre per 100 g, cooked to 250 g
    const oats = [
      { ...OATS[0]!, food: { ...OATS[0]!.food, macros: { ...OATS[0]!.food.macros, fibre: 10 } } },
    ];

    // When its preview is drawn
    await render(<RecipePreview ingredients={oats} cookedGrams={250} />);

    // Then it says 4 g fibre
    expect(screen.getByText('22 g carbohydrate · 2 g fat · 4 g fibre')).toBeOnTheScreen();
  });

  it('shows nothing, never 0 kcal, for a Recipe with no Cooked weight (DESIGN.md, Figures)', async () => {
    // Given 100 g of oats, not weighed

    // When its preview is drawn
    await render(<RecipePreview ingredients={OATS} />);

    // Then nothing is said per 100 g
    expect(screen.queryByText('Per 100 g')).not.toBeOnTheScreen();
    expect(screen.queryByText(/kcal/)).not.toBeOnTheScreen();
  });
});
