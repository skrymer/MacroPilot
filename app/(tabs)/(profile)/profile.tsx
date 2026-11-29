import { useRouter } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { NO_BUDGET, noRoom } from '@/components/budgetWords';
import { Button } from '@/components/Button';
import { CardHeading } from '@/components/CardHeading';
import { dateWords } from '@/components/DateField';
import { cm, kcal, kg, kgAWeek, spokenCm } from '@/components/figures';
import { Hairline } from '@/components/Hairline';
import { Notice } from '@/components/Notice';
import { SEXES, TRACKING, wordsOf } from '@/components/profileWords';
import { Text } from '@/components/Text';
import { Unreadable } from '@/components/Unreadable';
import { dailyDeficit, goalRoom } from '@/domain/goal';
import type { Profile as Details } from '@/domain/profile';
import { maintenanceOn, reviewFor } from '@/domain/review';
import { useToday } from '@/lifecycle/useToday';
import { useGoal } from '@/storage/useGoal';
import { useProfile } from '@/storage/useProfile';
import { useReviews } from '@/storage/useReviews';
import { useWeighIns } from '@/storage/useWeighIns';

/** A label and what it holds, read out as one row of a card. */
function Detail({ label, value, spoken }: { label: string; value: string; spoken?: string }) {
  return (
    <View
      accessible
      accessibilityLabel={`${label}, ${spoken ?? value}`}
      className="min-h-target flex-row flex-wrap items-center justify-between gap-x-grid-2 px-grid-2 py-grid-1"
    >
      <Text className="font-language text-body text-ink">{label}</Text>
      <Text className="font-language text-body text-ink-mid">{value}</Text>
    </View>
  );
}

const GOAL_ICON = { ios: 'flag.fill', android: 'flag' } as const;
const DETAILS_ICON = { ios: 'person.fill', android: 'person' } as const;

/** The Goal, above the details: what Setup needs before there can be one, or the way to set one. */
function GoalCard({ details }: { details: Details }) {
  const router = useRouter();
  const today = useToday();
  const { reviews } = useReviews();
  const { weighIns } = useWeighIns();
  const { goal: found, readAgain } = useGoal();
  if (found === 'unreadable') {
    return (
      <View className="gap-grid-2 rounded-card bg-surface p-grid-2">
        <CardHeading title="Goal" icon={GOAL_ICON} />
        <Unreadable words="Couldn’t load your goal" onRetry={() => void readAgain()} />
      </View>
    );
  }
  if (!Array.isArray(reviews) || !Array.isArray(found) || weighIns === 'unread') return null;
  // Today's maintenance, which the goal form judges a rate against, and so whether one would fit:
  // unknown when the weigh-ins cannot be read. The budget today stands at is the held review's, which
  // a change of details since does not move.
  const maintenance = Array.isArray(weighIns) ? maintenanceOn(details, weighIns, today) : undefined;
  const room = maintenance === undefined ? undefined : goalRoom(maintenance);
  // The review today is held to, which there is only once Setup is complete.
  const heldTo = reviewFor(reviews, today);
  const [goal] = found;
  return (
    <>
      <View className="gap-grid-2 rounded-card bg-surface p-grid-2">
        <CardHeading title="Goal" icon={GOAL_ICON} />
        {heldTo === undefined ? (
          <Text className="font-language text-body text-ink-mid">
            Save your details and log your weight on Today to set a goal.
          </Text>
        ) : goal ? (
          <>
            <View>
              <Text className="font-weighed text-title text-ink">
                {`${goal.startKg.toFixed(1)} → ${kg(goal.targetKg)}`}
              </Text>
              <Text className="font-language text-label text-ink-mid">
                {`${kgAWeek(goal.rateKgPerWeek)}, ${kcal(dailyDeficit(goal.rateKgPerWeek))} a day under maintenance`}
              </Text>
            </View>
            <Button label="Change goal" onPress={() => router.navigate('/goal')} secondary />
          </>
        ) : room === 'no budget' ? (
          <Text className="font-language text-body text-ink-mid">{NO_BUDGET}</Text>
        ) : room === 'no room' && maintenance !== undefined ? (
          // The second test only narrows the type: a room is judged only of a maintenance.
          <Text className="font-language text-body text-ink-mid">{noRoom(maintenance)}</Text>
        ) : (
          <>
            <Text className="font-language text-body text-ink-mid">
              {`You’re maintaining: your budget is your maintenance, ${kcal(heldTo.maintenanceKcal)} a day.`}
            </Text>
            <Button label="Set a goal" onPress={() => router.navigate('/goal')} secondary />
          </>
        )}
      </View>
    </>
  );
}

function Saved({ details }: { details: Details }) {
  const router = useRouter();
  return (
    <>
      <GoalCard details={details} />
      <View className="overflow-hidden rounded-card bg-surface">
        <View className="px-grid-2 pb-grid-1 pt-grid-2">
          <CardHeading title="Your details" icon={DETAILS_ICON} />
        </View>
        <Detail label="Sex" value={wordsOf(SEXES, details.sex)} />
        <Hairline />
        <Detail label="Birth date" value={dateWords(details.born)} />
        <Hairline />
        <Detail label="Height" value={cm(details.heightCm)} spoken={spokenCm(details.heightCm)} />
        <Hairline />
        <Detail label="Calorie tracking" value={wordsOf(TRACKING, details.countsCalories)} />
      </View>
      <Button label="Change details" onPress={() => router.navigate('/details')} secondary />
    </>
  );
}

export default function Profile() {
  const router = useRouter();
  const { profile: found, readAgain } = useProfile();
  const [details] = Array.isArray(found) ? found : [];
  return (
    // The page's root, or iOS's large title does not follow its scroll.
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerClassName="gap-grid-2 px-page py-grid-2"
    >
      {found === 'unread' ? null : found === 'unreadable' ? (
        <Unreadable words="Couldn’t load your profile" onRetry={() => void readAgain()} />
      ) : details ? (
        <Saved details={details} />
      ) : (
        <Notice
          title="No details yet"
          detail="Your sex, birth date and height set your first calorie budget and protein floor."
          action="Add your details"
          // Not `push`, which opens a second form over the first when it is pressed twice.
          onAction={() => router.navigate('/details')}
        />
      )}
    </ScrollView>
  );
}
