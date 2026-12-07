import { useCallback } from 'react';

import { totalsOf } from '@/domain/dailyLog';
import { dateOf, type LogDay } from '@/domain/day';
import { reviewFor } from '@/domain/review';
import { overLine } from '@/domain/verdict';
import { useToday } from '@/lifecycle/useToday';
import { useEntryStore } from '@/storage/EntryStoreContext';
import { useReading } from '@/storage/useReading';
import { useReviews } from '@/storage/useReviews';

/**
 * Where the day chosen would stand with an entry of `entryKcal` being typed, against the budget that
 * day is held to, once past it; nothing before Setup, under the budget, or with no figure typed.
 */
export function useOverLine(
  entryKcal: (day: string) => number | undefined,
  day: LogDay,
  /** The entry being corrected: the day is spoken of with its old figures taken out. */
  correcting?: number,
) {
  const on = dateOf(day, useToday());
  const entries = useEntryStore();
  const list = useCallback(() => entries.listOn(on), [entries, on]);
  const { found } = useReading(list);
  const { reviews } = useReviews();
  const heldTo = Array.isArray(reviews) ? reviewFor(reviews, on) : undefined;
  if (!Array.isArray(found) || heldTo === undefined) return undefined;
  const others = found.filter(({ id }) => id !== correcting);
  const line = overLine(totalsOf(others).calories, entryKcal(on), heldTo.budgetKcal);
  return line && { ...line, budgetKcal: heldTo.budgetKcal };
}
