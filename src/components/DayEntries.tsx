import { useCallback } from 'react';
import { View } from 'react-native';

import { totalsOf } from '@/domain/dailyLog';
import { reviewFor, type Review } from '@/domain/review';
import { shownName } from '@/domain/shownName';
import { verdictOn, type DayStanding } from '@/domain/verdict';
import type { LoggedEntry } from '@/storage/EntryStore';
import { useEntryStore } from '@/storage/EntryStoreContext';
import { useReading } from '@/storage/useReading';
import { useReviews } from '@/storage/useReviews';

import { entryWords } from './entryWords';
import { grams, talliedKcal } from './figures';
import { Pill } from './Pill';
import { Row } from './Row';
import { Text } from './Text';
import { Unreadable } from './Unreadable';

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

/** Under History's calendar, the picked day's entries as the stores have them. */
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
  const { found, readAgain } = useReading(list);
  const { reviews } = useReviews();
  if (found === 'unreadable') {
    return <Unreadable words="Couldn’t load your entries" onRetry={() => void readAgain()} />;
  }
  if (!Array.isArray(found)) return null;
  const heldTo = Array.isArray(reviews) ? reviewFor(reviews, day) : undefined;
  return <EntriesPanel day={day} today={today} entries={found} heldTo={heldTo} />;
}

/**
 * A day's entries, read-only: its heading and verdict, its totals, and its rows oldest first.
 */
export function EntriesPanel({
  day,
  today,
  entries,
  heldTo,
}: {
  /** As `2026-11-26`. */
  day: string;
  today: string;
  entries: readonly LoggedEntry[];
  /** The review that held the day; undefined before the first, which gives no verdict. */
  heldTo?: Review;
}) {
  const totals = totalsOf(entries);
  // Of the budget and floor of the review that held the day; before the first, the totals alone.
  const calories = `${totals.estimated ? 'about ' : ''}${talliedKcal(totals.calories)}${heldTo ? ` of ${talliedKcal(heldTo.budgetKcal)}` : ''}`;
  const protein =
    totals.protein === undefined
      ? 'protein not stated'
      : `${totals.proteinStated === 'some' ? 'at least ' : ''}${grams(totals.protein)} protein${heldTo ? ` of ${grams(heldTo.proteinFloorG)}` : ''}`;
  return (
    <View>
      <View className="flex-row flex-wrap items-center justify-between gap-x-grid-2">
        <Text accessibilityRole="header" className="font-language-bold text-body text-ink">
          Entries
        </Text>
        {heldTo ? (
          <Pill words={VERDICT_WORDS[verdictOn(day, today, totals, entries.length, heldTo)]} />
        ) : null}
      </View>
      <Text className="font-language text-label text-ink-mid">{`${calories} · ${protein}`}</Text>
      {entries.map((entry) => {
        const name = shownName(entry.name);
        return <Row key={entry.id} name={name} {...entryWords(name, entry)} />;
      })}
    </View>
  );
}
