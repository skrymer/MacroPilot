import { useRouter } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { HEADING_ICON, ListHeading } from '@/components/CardHeading';
import { dateWords } from '@/components/DateField';
import { grams, kcal, kg } from '@/components/figures';
import { Notice } from '@/components/Notice';
import { Text } from '@/components/Text';
import type { Review } from '@/domain/review';
import { missingForSetup } from '@/domain/setup';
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

/** A review in full: its date and basis, the budget as a figure, then trend, maintenance and floor. */
function FullRow({ review }: { review: Review }) {
  return (
    <View className="gap-1 px-grid-2 py-3">
      <View className="flex-row flex-wrap items-center justify-between gap-x-grid-2">
        <Text className="font-language-bold text-label text-ink-mid">{dateWords(review.day)}</Text>
        <BasisPill basis={review.basis} />
      </View>
      <View className="flex-row items-baseline gap-grid-1">
        <Text className="font-weighed text-figure text-ink">{Math.round(review.budgetKcal)}</Text>
        <Text className="font-language text-body text-ink-mid">kcal budget</Text>
      </View>
      <Text className="font-language text-label text-ink-mid">
        {`${kg(review.trendKg)} trend · ${kcal(review.maintenanceKcal)} maint · ${grams(review.proteinFloorG)} protein`}
      </Text>
    </View>
  );
}

function Ledger({ reviews }: { reviews: readonly Review[] }) {
  const newest = reviews[reviews.length - 1];
  return (
    <View className="overflow-hidden rounded-card bg-surface">
      <ListHeading title="Weekly reviews" icon={HEADING_ICON.reviews} />
      {newest ? <FullRow review={newest} /> : null}
    </View>
  );
}

export default function Progress() {
  const router = useRouter();
  const { profile } = useProfile();
  const { weighIns } = useWeighIns();
  const { reviews } = useReviews();
  if (!Array.isArray(profile) || !Array.isArray(weighIns) || !Array.isArray(reviews)) return null;
  const missing = missingForSetup(profile[0], weighIns);
  return (
    // The page's root, or iOS's large title does not follow its scroll.
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerClassName="gap-grid-2 px-page py-grid-2"
    >
      {reviews.length > 0 ? (
        <Ledger reviews={reviews} />
      ) : missing.includes('details') ? (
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
      )}
    </ScrollView>
  );
}
