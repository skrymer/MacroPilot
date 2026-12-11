import { useCallback } from 'react';
import { View } from 'react-native';

import { totalsOf } from '@/domain/dailyLog';
import { reviewFor, type Review } from '@/domain/review';
import { shownName } from '@/domain/shownName';
import { verdictOn } from '@/domain/verdict';
import type { LoggedEntry } from '@/storage/EntryStore';
import { useEntryStore } from '@/storage/EntryStoreContext';
import { useReading } from '@/storage/useReading';
import { useReviews } from '@/storage/useReviews';

import { entryWords, heldTotalsWords } from './entryWords';
import { Pill } from './Pill';
import { Row } from './Row';
import { Text } from './Text';
import { Unreadable } from './Unreadable';
import { VERDICT_WORDS } from './verdictWords';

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
  const { reviews, readAgain: readReviewsAgain } = useReviews();
  if (found === 'unreadable') {
    return <Unreadable words="Couldn’t load your entries" onRetry={() => void readAgain()} />;
  }
  if (reviews === 'unreadable') {
    return (
      <Unreadable words="Couldn’t load your targets" onRetry={() => void readReviewsAgain()} />
    );
  }
  // Not before the targets are read, or a day held to one shows first as one without.
  if (!Array.isArray(found) || !Array.isArray(reviews)) return null;
  const heldTo = reviewFor(reviews, day);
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
      <Text className="font-language text-label text-ink-mid">
        {heldTotalsWords(totals, heldTo)}
      </Text>
      {/* A row keeps a card's inset; out of one, its words line up with the heading's. */}
      <View className="-mx-grid-2">
        {entries.map((entry) => {
          const name = shownName(entry.name);
          return <Row key={entry.id} name={name} {...entryWords(name, entry)} />;
        })}
      </View>
    </View>
  );
}
