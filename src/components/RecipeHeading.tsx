import { shownName } from '@/domain/shownName';

import { Text } from './Text';

/**
 * A Recipe's name as a weighing page's first line: the bar says what the form does, and the Recipe
 * is named whole here, wrapping as it must (DESIGN.md, *Forms*).
 */
export function RecipeHeading({ name }: { name: string }) {
  return (
    <Text accessibilityRole="header" className="font-language-bold text-title text-ink">
      {shownName(name)}
    </Text>
  );
}
