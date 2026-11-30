import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { BudgetChart } from '@/components/BudgetChart';
import { Button } from '@/components/Button';
import { HEADING_ICON, ListHeading } from '@/components/CardHeading';
import { dateWords, dayWords } from '@/components/DateField';
import { Failure } from '@/components/Failure';
import { grams, kcal, kg } from '@/components/figures';
import { Hairline } from '@/components/Hairline';
import { Notice } from '@/components/Notice';
import { OpeningRow } from '@/components/OpeningRow';
import { ShowAll } from '@/components/ShowAll';
import { Text } from '@/components/Text';
import { Unreadable } from '@/components/Unreadable';
import { budgetChange } from '@/domain/ledger';
import type { Review } from '@/domain/review';
import { missingForSetup } from '@/domain/setup';
import { useClock } from '@/lifecycle/ClockContext';
import { dayAt } from '@/lifecycle/dayAt';
import { useReviewingStore } from '@/storage/ReviewingStoreContext';
import { useProfile } from '@/storage/useProfile';
import { useReviews } from '@/storage/useReviews';
import { useWeighIns } from '@/storage/useWeighIns';

const DETAIL =
  'Each week MacroPilot recalculates your calorie budget and protein floor from your trend weight.';

const BASIS_WORDS: Record<Review['basis'], string> = { seed: 'Seed' };

/** Where a review's maintenance came from, as a quiet outlined pill: it is not a standing. */
function BasisPill({ basis }: { basis: Review['basis'] }) {
  return (
    <View className="rounded-full border border-edge px-2">
      <Text className="font-language text-label text-ink-mid">{BASIS_WORDS[basis]}</Text>
    </View>
  );
}

/** How far the budget moved from the review before, never green or red; nothing when it did not. */
function Change({ change }: { change: number | undefined }) {
  if (change === undefined) return null;
  const up = change > 0;
  return (
    <Text
      accessibilityLabel={`${up ? 'up' : 'down'} by ${Math.abs(change)} calories from the review before`}
      className="font-language text-label text-ink-mid"
    >
      {up ? `▲ +${change}` : `▼ −${-change}`}
    </Text>
  );
}

/** A review in full: its date and basis, the budget as a figure, then trend, maintenance and floor. */
function FullRow({ review, before }: { review: Review; before?: Review }) {
  return (
    <View className="gap-1 px-grid-2 py-3">
      <View className="flex-row flex-wrap items-center justify-between gap-x-grid-2">
        <Text className="font-language-bold text-label text-ink-mid">{dateWords(review.day)}</Text>
        <BasisPill basis={review.basis} />
      </View>
      <View className="flex-row flex-wrap items-baseline justify-between gap-x-grid-2">
        <View className="flex-row items-baseline gap-grid-1">
          <Text className="font-weighed text-figure text-ink">{Math.round(review.budgetKcal)}</Text>
          <Text className="font-language text-body text-ink-mid">kcal budget</Text>
        </View>
        <Change change={budgetChange(review.budgetKcal, before?.budgetKcal)} />
      </View>
      <Text className="font-language text-label text-ink-mid">
        {`${kg(review.trendKg)} trend · ${kcal(review.maintenanceKcal)} maint · ${grams(review.proteinFloorG)} protein`}
      </Text>
    </View>
  );
}

/** An earlier review on one line: date and basis, its change and budget. Opens to the rest. */
function LineRow({ review, before }: { review: Review; before?: Review }) {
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
          <Text className="font-language text-body text-ink">{dayWords(review.day)}</Text>
          <Text className="font-language text-label text-ink-mid">{BASIS_WORDS[review.basis]}</Text>
        </View>
        <View className="flex-row items-center gap-grid-1">
          <Change change={budgetChange(review.budgetKcal, before?.budgetKcal)} />
          <Text className="font-weighed text-body text-ink">{kcal(review.budgetKcal)}</Text>
        </View>
      </View>
    </OpeningRow>
  );
}

function Ledger({ reviews }: { reviews: readonly Review[] }) {
  const newest = reviews[reviews.length - 1];
  const older = reviews.slice(0, -1).reverse();
  const [all, setAll] = useState(false);
  return (
    <View className="overflow-hidden rounded-card bg-surface">
      <ListHeading title="Weekly reviews" icon={HEADING_ICON.reviews} />
      <BudgetChart reviews={reviews} />
      <Hairline />
      {newest ? <FullRow review={newest} before={reviews[reviews.length - 2]} /> : null}
      {(all ? older : older.slice(0, 4)).map((review, i) => (
        <View key={review.day}>
          <Hairline />
          <LineRow review={review} before={older[i + 1]} />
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

/** Runs a review dated today, the day read at the press; a failure is said under the button. */
function RunReview() {
  const reviewing = useReviewingStore();
  const clock = useClock();
  const [failed, setFailed] = useState(false);
  const run = async () => {
    setFailed(false);
    try {
      await reviewing.runReviewByHand(dayAt(clock, clock.now()));
    } catch {
      setFailed(true);
    }
  };
  return (
    <View className="gap-grid-1">
      <Button label="Run review now" onPress={() => void run()} secondary />
      {failed ? <Failure words="Could not run the review" /> : null}
    </View>
  );
}

/** Before Setup, the quiet empty state, naming what Setup still lacks and the way to it. */
function NoReviews() {
  const router = useRouter();
  const { profile } = useProfile();
  const { weighIns } = useWeighIns();
  if (!Array.isArray(profile) || !Array.isArray(weighIns)) return null;
  const missing = missingForSetup(profile[0], weighIns);
  return missing.includes('details') ? (
    <Notice
      title="No weekly reviews yet"
      detail={`${DETAIL} Add your details${missing.includes('weigh-in') ? ' and log your weight' : ''}, and your first review will appear here.`}
      action="Add your details"
      onAction={() => router.navigate('/details')}
    />
  ) : (
    <Notice
      title="No weekly reviews yet"
      detail={`${DETAIL} Log your weight, and your first review will appear here.`}
      action="Log weight"
      onAction={() => router.navigate('/log-weight')}
    />
  );
}

export default function Progress() {
  const { reviews, readAgain } = useReviews();
  return (
    // The page's root, or iOS's large title does not follow its scroll.
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerClassName="gap-grid-2 px-page py-grid-2"
    >
      {reviews === 'unread' ? null : reviews === 'unreadable' ? (
        <Unreadable words="Couldn’t load your reviews" onRetry={() => void readAgain()} />
      ) : reviews.length > 0 ? (
        <>
          <Ledger reviews={reviews} />
          <RunReview />
        </>
      ) : (
        <NoReviews />
      )}
    </ScrollView>
  );
}
