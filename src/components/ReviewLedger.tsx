import { useState } from 'react';
import { View } from 'react-native';

import { newestFirst } from '@/domain/ledger';
import type { Review } from '@/domain/review';

import { BudgetChart } from './BudgetChart';
import { HEADING_ICON, ListHeading } from './CardHeading';
import { dateWords } from './DateField';
import { monthDayWords } from './dayWords';
import { FIGURE_SET } from './figureSet';
import { grams, kcal, kg, spokenKcal } from './figures';
import { Hairline } from './Hairline';
import { OpeningRow } from './OpeningRow';
import { ShowAll } from './ShowAll';
import { Text } from './Text';

const BASIS_WORDS: Record<Review['basis'], string> = {
  adaptive: 'Adaptive',
  held: 'Held',
  seed: 'Seed',
};

/** Where a review's maintenance came from, and why where it was held: *Held · thin log*. */
const basisWords = ({ basis, heldReason }: Review) =>
  heldReason ? `${BASIS_WORDS[basis]} · ${heldReason}` : BASIS_WORDS[basis];

/** Where a review's maintenance came from, as a quiet outlined pill: it is not a standing. */
function BasisPill({ review }: { review: Review }) {
  return (
    <View className="rounded-full border border-edge px-2">
      <Text className="font-language text-label text-ink-mid">{basisWords(review)}</Text>
    </View>
  );
}

/** How far the budget moved from the review before, never green or red; nothing when it did not. */
function Change({ change }: { change: number | undefined }) {
  if (change === undefined) return null;
  const up = change > 0;
  return (
    <Text
      accessibilityLabel={`${up ? 'up' : 'down'} by ${spokenKcal(Math.abs(change))} from the review before`}
      className="font-language text-label text-ink-mid"
    >
      {up ? `▲ +${change}` : `▼ −${-change}`}
    </Text>
  );
}

type Row = { review: Review; changeKcal: number | undefined };

/** A review in full: its date and basis, the budget as a figure, then trend, maintenance and floor. */
function FullRow({ row: { review, changeKcal } }: { row: Row }) {
  return (
    <View className="gap-1 px-grid-2 py-3">
      <View className="flex-row flex-wrap items-center justify-between gap-x-grid-2">
        <Text className="font-language-bold text-label text-ink-mid">{dateWords(review.day)}</Text>
        <BasisPill review={review} />
      </View>
      <View className="flex-row flex-wrap items-baseline justify-between gap-x-grid-2">
        <View className="flex-row items-baseline gap-grid-1">
          <Text className={`text-figure ${FIGURE_SET.weighed}`}>
            {Math.round(review.budgetKcal)}
          </Text>
          <Text className="font-language text-body text-ink-mid">kcal budget</Text>
        </View>
        <Change change={changeKcal} />
      </View>
      {/* Short, as the reference's phone card has it: the line it stands on is a summary. */}
      <Text className="font-language text-label text-ink-mid">
        {`${kg(review.trendKg)} trend · ${kcal(review.maintenanceKcal)} maint · ${grams(review.proteinFloorG)} protein`}
      </Text>
    </View>
  );
}

/** An earlier review on one line: date and basis, its change and budget. Opens to the rest in full. */
function LineRow({ row: { review, changeKcal } }: { row: Row }) {
  return (
    <OpeningRow
      opened={
        <Text className="font-language text-label text-ink-mid">
          {`${kg(review.trendKg)} trend · ${kcal(review.maintenanceKcal)} maintenance · ${grams(review.proteinFloorG)} protein floor`}
        </Text>
      }
    >
      <View className="flex-row flex-wrap items-center justify-between gap-x-grid-2">
        <View className="flex-row items-center gap-grid-1">
          <Text className="font-language text-body text-ink">{monthDayWords(review.day)}</Text>
          <Text className="font-language text-label text-ink-mid">{basisWords(review)}</Text>
        </View>
        {/* Wrapped under a long basis, the figure keeps to the right as on every other row. */}
        <View className="ml-auto flex-row items-center gap-grid-1">
          <Change change={changeKcal} />
          <Text className={`text-body ${FIGURE_SET.weighed}`}>{kcal(review.budgetKcal)}</Text>
        </View>
      </View>
    </OpeningRow>
  );
}

/**
 * The *Weekly reviews* card, of reviews oldest first: the budget charted across all of them, the
 * newest in full, the next four on a line each, and the rest on the card's own *Show all*.
 */
export function ReviewLedger({ reviews }: { reviews: readonly Review[] }) {
  const [newest, ...older] = newestFirst(reviews);
  const [all, setAll] = useState(false);
  return (
    <View className="overflow-hidden rounded-card bg-surface">
      <ListHeading title="Weekly reviews" icon={HEADING_ICON.reviews} />
      <BudgetChart reviews={reviews} />
      <Hairline />
      {newest ? <FullRow row={newest} /> : null}
      {(all ? older : older.slice(0, 4)).map((row) => (
        <View key={row.review.day}>
          <Hairline />
          <LineRow row={row} />
        </View>
      ))}
      {older.length > 4 ? (
        <>
          <Hairline />
          <ShowAll
            label={all ? 'Show less' : `Show all ${reviews.length}`}
            opens={all ? 'up' : 'down'}
            onPress={() => setAll(!all)}
          />
        </>
      ) : null}
    </View>
  );
}
