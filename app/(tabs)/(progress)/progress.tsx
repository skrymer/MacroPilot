import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Button } from '@/components/Button';
import { Failure } from '@/components/Failure';
import { Notice } from '@/components/Notice';
import { ReviewLedger } from '@/components/ReviewLedger';
import { Unreadable } from '@/components/Unreadable';
import { missingForSetup } from '@/domain/setup';
import { useClock } from '@/lifecycle/ClockContext';
import { dayAt } from '@/lifecycle/dayAt';
import { useReviewingStore } from '@/storage/ReviewingStoreContext';
import { useProfile } from '@/storage/useProfile';
import { useReviews } from '@/storage/useReviews';
import { useWeighIns } from '@/storage/useWeighIns';

const DETAIL =
  'Each week MacroPilot recalculates your calorie budget and protein floor from your trend weight.';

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
  const { profile, readAgain: readProfileAgain } = useProfile();
  const { weighIns, readAgain: readWeighInsAgain } = useWeighIns();
  if (profile === 'unreadable') {
    return (
      <Unreadable words="Couldn’t load your profile" onRetry={() => void readProfileAgain()} />
    );
  }
  if (weighIns === 'unreadable') {
    return (
      <Unreadable words="Couldn’t load your weight" onRetry={() => void readWeighInsAgain()} />
    );
  }
  if (!Array.isArray(profile) || !Array.isArray(weighIns)) return null;
  const missing = missingForSetup(profile[0], weighIns);
  const details = missing.includes('details');
  const asked = details
    ? `Add your details${missing.includes('weigh-in') ? ' and log your weight' : ''}`
    : 'Log your weight';
  return (
    <Notice
      title="No weekly reviews yet"
      detail={`${DETAIL} ${asked}, and your first review will appear here.`}
      action={details ? 'Add your details' : 'Log weight'}
      onAction={() => router.navigate(details ? '/details' : '/log-weight')}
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
          <ReviewLedger reviews={reviews} />
          <RunReview />
        </>
      ) : (
        <NoReviews />
      )}
    </ScrollView>
  );
}
