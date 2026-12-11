import { useCallback } from 'react';
import { View } from 'react-native';

import { totalsOf } from '@/domain/dailyLog';
import { reviewFor } from '@/domain/review';
import { shownName } from '@/domain/shownName';
import { verdictOn, type DayStanding } from '@/domain/verdict';
import { useEntryStore } from '@/storage/EntryStoreContext';
import { useReading } from '@/storage/useReading';
import { useReviews } from '@/storage/useReviews';

import { entryWords } from './entryWords';
import { grams, talliedKcal } from './figures';
import { Row } from './Row';
import { Text } from './Text';

/** Each standing of a day in words (CONTEXT.md, *Day's verdict*). */
const VERDICT_WORDS = {
  'over budget': 'Over budget',
  'slightly over': 'Slightly over',
  'on target': 'On target',
  'in progress': 'In progress',
  'protein short': 'Protein short',
  'nothing logged': 'Nothing logged',
  'nothing logged yet': 'Nothing logged yet',
} as const satisfies Record<DayStanding, string>;

/**
 * Under History's calendar, the picked day's entries, read-only, and its verdict against the review
 * that held it.
 */
export function DayEntries({
  day,
  today,
}: {
  /** As `2026-11-26`. */
  day: string;
  today: string;
}) {
  const store = useEntryStore();
  const list = useCallback(() => store.listOn(day), [store, day]);
  const { found } = useReading(list);
  const { reviews } = useReviews();
  if (!Array.isArray(found)) return null;
  const heldTo = Array.isArray(reviews) ? reviewFor(reviews, day) : undefined;
  const totals = totalsOf(found);
  return (
    <View>
      {heldTo ? (
        <>
          <Text className="font-language text-body text-ink">
            {VERDICT_WORDS[verdictOn(day, today, totals, found.length, heldTo)]}
          </Text>
          <Text className="font-language text-label text-ink-mid">
            {`${totals.estimated ? 'about ' : ''}${talliedKcal(totals.calories)} of ${talliedKcal(heldTo.budgetKcal)} · ${
              totals.protein === undefined
                ? 'protein not stated'
                : `${totals.proteinStated === 'some' ? 'at least ' : ''}${grams(totals.protein)} protein of ${grams(heldTo.proteinFloorG)}`
            }`}
          </Text>
        </>
      ) : null}
      {found.map((entry) => {
        const name = shownName(entry.name);
        return <Row key={entry.id} name={name} {...entryWords(name, entry)} />;
      })}
    </View>
  );
}
