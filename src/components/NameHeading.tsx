import { shownName } from '@/domain/shownName';

import { Text } from './Text';

/**
 * A food's or a Recipe's name as a form page's first line: the bar says what the form does, and what
 * it is of is named whole here, wrapping as it must (DESIGN.md, *Forms*).
 */
export function NameHeading({ name }: { name: string }) {
  return (
    <Text accessibilityRole="header" className="font-language-bold text-title text-ink">
      {shownName(name)}
    </Text>
  );
}
