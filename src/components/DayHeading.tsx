import type { Totals } from '@/domain/dailyLog';

import { ListHeading, type HEADING_ICON } from './CardHeading';
import { tallyWords } from './entryWords';
import { FIGURE_SET } from './figureSet';
import { Text } from './Text';

/** A day's entries' heading, as their card's first row: its title and icon, and their tally beside it. */
export function DayHeading({
  title,
  icon,
  count,
  totals,
}: {
  title: string;
  icon: (typeof HEADING_ICON)[keyof typeof HEADING_ICON];
  count: number;
  totals: Totals;
}) {
  const { count: entries, calories, caloriesKind, spoken } = tallyWords(count, totals);
  return (
    <ListHeading title={title} icon={icon}>
      <Text accessibilityLabel={spoken} className="font-language text-label text-ink-mid">
        {`${entries} · `}
        <Text className={FIGURE_SET[caloriesKind]}>{calories}</Text>
      </Text>
    </ListHeading>
  );
}
