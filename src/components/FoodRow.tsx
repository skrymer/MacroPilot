import type { Food } from '@/domain/food';
import { shownName } from '@/domain/shownName';

import { grams, spokenGrams } from './figures';
import { per100gWords } from './per100gWords';
import { ingredientCount } from './recipeWords';
import { Row } from './Row';

/** A food and its figures per 100 g, and the way to log it where `onLog` is given. */
export function FoodRow({
  food: { name, macros },
  onLog,
  verb = 'Log',
  onOpen,
  onDelete,
  made,
}: {
  food: Food;
  onLog?: () => void;
  /** What pressing it does, said first to a screen reader: *Log Oats*, or *Add Oats* to a Recipe. */
  verb?: string;
  /** Opens the Food to edit it: the press of its row on Foods, where `onLog` is not given. */
  onOpen?: () => void;
  /** A screen reader's *Delete*, in place of the swipe it cannot make. */
  onDelete?: () => void;
  /** A weighed Recipe's: how many Ingredients it holds and what it makes (#392). */
  made?: { ingredients: number; cookedGrams: number };
}) {
  const shown = shownName(name);
  const words = per100gWords(macros);
  const recipe =
    made && `Recipe · ${ingredientCount(made.ingredients)} · makes ${grams(made.cookedGrams)}`;
  const spoken = made
    ? `${shown}, Recipe, ${ingredientCount(made.ingredients)}, makes ${spokenGrams(made.cookedGrams)}, ${words.spoken}`
    : `${shown}, ${words.spoken}`;
  return (
    <Row
      name={shown}
      detail={recipe ?? words.detail}
      figure={words.figure}
      spoken={onLog ? `${verb} ${spoken}` : spoken}
      onPress={onLog ?? onOpen}
      onDelete={onDelete}
    />
  );
}
