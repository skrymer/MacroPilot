import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Button } from '@/components/Button';
import { Failure } from '@/components/Failure';
import { GoalCard } from '@/components/GoalCard';
import { IntakeBreakdown } from '@/components/IntakeBreakdown';
import { Notice } from '@/components/Notice';
import { PageRow } from '@/components/PageRow';
import { ReviewLedger } from '@/components/ReviewLedger';
import { Unreadable } from '@/components/Unreadable';
import { LONGEST_WINDOW_DAYS, WeightTimeline } from '@/components/WeightTimeline';
import { daysBefore } from '@/domain/day';
import { isCounting } from '@/domain/profile';
import { goalProgress } from '@/domain/progress';
import { missingForSetup } from '@/domain/setup';
import { trendWeight } from '@/domain/trend';
import { useClock } from '@/lifecycle/ClockContext';
import { dayAt } from '@/lifecycle/dayAt';
import { useToday } from '@/lifecycle/useToday';
import { useReviewingStore } from '@/storage/ReviewingStoreContext';
import { useCaloriesFrom } from '@/storage/useCaloriesFrom';
import { useGoal } from '@/storage/useGoal';
import { useProfile } from '@/storage/useProfile';
import { useReviews } from '@/storage/useReviews';
import { useWeighIns } from '@/storage/useWeighIns';

const DETAIL =
  'Each week MacroPilot reviews your calorie budget and protein floor from your trend weight.';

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
  const router = useRouter();
  const { reviews, readAgain } = useReviews();
  const today = useToday();
  const { goal } = useGoal();
  const { weighIns } = useWeighIns();
  const { profile } = useProfile();
  // The Calories under Your weight, from the first day of its longest window.
  const { entries } = useCaloriesFrom(daysBefore(today, LONGEST_WINDOW_DAYS - 1));
  // Where the trend stands on the running Goal, in the card above the reviews.
  const running = Array.isArray(goal) ? goal[0] : undefined;
  const progress =
    running && Array.isArray(weighIns) ? goalProgress(running, weighIns, today) : undefined;
  const nowKg = Array.isArray(weighIns) ? trendWeight(weighIns) : undefined;
  const counting = Array.isArray(profile) && isCounting(profile[0]);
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
          {running && progress && nowKg !== undefined ? (
            <GoalCard goal={running} progress={progress} nowKg={nowKg} />
          ) : null}
          {Array.isArray(weighIns) ? (
            <WeightTimeline
              weighIns={weighIns}
              today={today}
              intake={counting && Array.isArray(entries) ? { entries, reviews } : undefined}
            />
          ) : null}
          <View className="overflow-hidden rounded-card bg-surface">
            <PageRow
              name="History"
              detail="Every day’s weight"
              onPress={() => router.navigate('/history')}
            />
          </View>
          {counting ? <IntakeBreakdown today={today} /> : null}
          <ReviewLedger reviews={reviews} />
          <RunReview />
        </>
      ) : (
        <NoReviews />
      )}
    </ScrollView>
  );
}
