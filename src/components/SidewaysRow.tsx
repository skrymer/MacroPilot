import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';

/**
 * One line of things scrolled sideways to the screen's edge, inside a page's padding (DESIGN.md,
 * *Lists and rows*: Log's Frequent foods and tag chips). With the filter's keyboard up, a press acts
 * at once, rather than only closing the keyboard: on #282 and #284 a row without it swallowed the
 * first tap (rn-dev, *Gotchas*).
 */
export function SidewaysRow({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      className="-mx-page"
      contentContainerClassName="gap-grid-1 px-page"
    >
      {children}
    </ScrollView>
  );
}
