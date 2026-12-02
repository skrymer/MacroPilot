import { useNavigation, useRouter } from 'expo-router';
import { useCallback, useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { FlatList, View } from 'react-native';

import { dayWords } from '@/components/dayWords';
import { NO_BUDGET } from '@/components/budgetWords';
import { HEADING_ICON, ListHeading } from '@/components/CardHeading';
import { HeldLine } from '@/components/HeldLine';
import { heldLine } from '@/components/heldWords';
import { CardSlice } from '@/components/CardSlice';
import { ChangedCard } from '@/components/ChangedCard';
import { DayRing, type Standing } from '@/components/DayRing';
import { DeletableRow } from '@/components/DeletableRow';
import { EmptyLine } from '@/components/EmptyLine';
import { entryFigures, entryWords, tallyWords, totalsWords } from '@/components/entryWords';
import { kg, spokenKg } from '@/components/figures';
import { FIGURE_SET } from '@/components/figureSet';
import { GoalRow } from '@/components/GoalRow';
import { MaintainingRow } from '@/components/MaintainingRow';
import { Hairline } from '@/components/Hairline';
import { useLogged } from '@/components/LoggedContext';
import { proteinWords } from '@/components/proteinWords';
import { Row } from '@/components/Row';
import { ShowAll } from '@/components/ShowAll';
import { Text } from '@/components/Text';
import { TextAction } from '@/components/TextAction';
import { Unreadable } from '@/components/Unreadable';
import { useDelete } from '@/components/useDelete';
import { ReachedCard } from '@/components/ReachedCard';
import { ReducedCard } from '@/components/ReducedCard';
import { useFailedInView } from '@/components/useFailedInView';
import { totalsOf, type Totals as DayTotals } from '@/domain/dailyLog';
import { daysAfter } from '@/domain/day';
import { isReduced, maintenanceSince } from '@/domain/goal';
import { drift, goalProgress } from '@/domain/progress';
import { observedRate, trendWeight } from '@/domain/trend';
import { reviewFor, targetsChanged, type Review } from '@/domain/review';
import { givesNoBudget, missingForSetup } from '@/domain/setup';
import { shownName } from '@/domain/shownName';
import { againstBudget, againstFloor, dayVerdict, type Verdict } from '@/domain/verdict';
import { weighInOn, type WeighIn } from '@/domain/weighIn';
import { useToday } from '@/lifecycle/useToday';
import type { LoggedEntry } from '@/storage/EntryStore';
import { useEntryStore } from '@/storage/EntryStoreContext';
import { useReviewingStore } from '@/storage/ReviewingStoreContext';
import { useClosedCards } from '@/storage/useClosedCards';
import { useGoal } from '@/storage/useGoal';
import { usePastGoals } from '@/storage/usePastGoals';
import { useReading } from '@/storage/useReading';
import { useProfile } from '@/storage/useProfile';
import { useReviews } from '@/storage/useReviews';
import { useWeighIns } from '@/storage/useWeighIns';

const PROTEIN_SET = { ...FIGURE_SET, weighed: 'font-language text-ink-mid' };

function Totals({
  totals,
  count,
  children,
}: {
  totals: DayTotals;
  count: number;
  /** The card's last row. */
  children: ReactNode;
}) {
  const { calories, caloriesKind, protein, proteinKind, spoken } = totalsWords(totals);
  return (
    <View className="rounded-card bg-surface p-grid-2">
      <View
        accessible
        accessibilityLabel={`${spoken} today${count === 0 ? ', nothing logged yet' : ''}`}
      >
        <Text className={`text-title ${FIGURE_SET[caloriesKind]}`}>{calories}</Text>
        <Text className={`text-label ${PROTEIN_SET[proteinKind]}`}>{protein}</Text>
        {count === 0 ? (
          <Text className="font-language text-label text-ink-mid">Nothing logged yet</Text>
        ) : null}
      </View>
      <View className="mt-grid-2">{children}</View>
    </View>
  );
}

/**
 * How each verdict is shown: its words and their ink, and where the day stands against its budget
 * alone, the hue its arc takes and, past the budget, its figure (`ink` there; within, the figure is
 * set as any figure is).
 */
const VERDICT = {
  'over budget': { words: 'Over budget', ink: 'text-over', standing: 'over' },
  'slightly over': { words: 'Slightly over', ink: 'text-slightly-over', standing: 'slightly-over' },
  'on target': { words: 'On target', ink: 'text-within-words', standing: 'within' },
  'in progress': { words: 'In progress', ink: 'text-ink-mid', standing: 'within' },
} as const satisfies Record<Verdict, { words: string; ink: string; standing: Standing }>;

/** An empty day is an empty track, and says so rather than that it is in progress. */
const NOTHING_LOGGED = { words: 'Nothing logged yet', ink: 'text-ink-mid' };

/**
 * The day card once the day is held to a review: what is left of the budget or how far past it, and
 * the day's verdict in words, read out as one; the card's last row is the caller's.
 */
function RingCard({
  totals,
  count,
  review,
  children,
}: {
  totals: DayTotals;
  count: number;
  review: Review;
  children: ReactNode;
}) {
  const { kcal, over, share } = againstBudget(totals.calories, review.budgetKcal);
  const centre = String(Math.round(kcal));
  const unit = over ? 'kcal over' : 'kcal left';
  const judged = VERDICT[dayVerdict(totals, review)];
  const verdict = count === 0 ? NOTHING_LOGGED : judged;
  // The arc, the figure and the verdict say one thing: where the day stands (DESIGN.md, *The axes*).
  const { standing } = judged;
  // A day of estimates alone is set lighter and says so (DESIGN.md, *Figures*).
  const about = totals.estimated;
  const kind = about ? 'estimated' : 'weighed';
  // Protein's standing in words, never in hue alone (DESIGN.md, *Signature: the rings*).
  const floor = againstFloor(totals, review.proteinFloorG);
  const protein = proteinWords(floor, review.proteinFloorG);
  return (
    <View className="rounded-card bg-surface p-grid-2">
      <View
        accessible
        accessibilityLabel={`${verdict.words}, ${about ? 'about ' : ''}${centre} ${unit}, ${protein.spoken}${review.heldReason ? `. ${heldLine(review.heldReason)}` : ''}`}
        className="items-center"
      >
        <DayRing share={share} proteinShare={floor.share} standing={standing}>
          {about ? <Text className="font-language text-label text-ink-mid">about</Text> : null}
          <Text
            className={`text-figure ${
              standing === 'within'
                ? FIGURE_SET[kind]
                : `${about ? 'font-estimated' : 'font-weighed'} ${judged.ink}`
            }`}
          >
            {centre}
          </Text>
          <Text className="font-language text-label text-ink-mid">{unit}</Text>
        </DayRing>
        <Text className={`mt-grid-1 text-center font-language-bold text-body ${verdict.ink}`}>
          {verdict.words}
        </Text>
        {/* Protein Not stated is words in italic ink-dim, as DESIGN.md's *Figures* sets it. */}
        <Text
          className={`text-center text-label ${
            floor.standing === 'not stated' ? FIGURE_SET.notStated : 'font-language text-ink-mid'
          }`}
        >
          {protein.shown}
        </Text>
        {review.heldReason ? <HeldLine reason={review.heldReason} /> : null}
      </View>
      <View className="mt-grid-2">{children}</View>
    </View>
  );
}

/**
 * Before Setup, what is missing for a calorie budget and the way to it: a weigh-in is logged here, and
 * the details on Profile. Nothing once both are there.
 */
function SetupLine({
  missing,
  noBudget,
  onProfile,
  onWeighIn,
}: {
  missing: readonly ('details' | 'weigh-in')[];
  /** Setup is complete, and its details give no calorie budget. */
  noBudget: boolean;
  onProfile: () => void;
  onWeighIn: () => void;
}) {
  if (noBudget) {
    return (
      <EmptyLine
        words={NO_BUDGET}
        action="Profile"
        onAction={onProfile}
        also={{ action: 'Log weight', onAction: onWeighIn }}
      />
    );
  }
  if (missing.length === 0) return null;
  const hasWeighIn = !missing.includes('weigh-in');
  if (!missing.includes('details')) {
    return (
      <EmptyLine
        words="Log your weight to see your calorie budget"
        action="Log weight"
        onAction={onWeighIn}
      />
    );
  }
  return (
    <EmptyLine
      words={`Add your details${hasWeighIn ? '' : ' and log your weight'} to see your calorie budget`}
      action="Profile"
      onAction={onProfile}
    />
  );
}

/** Today's weigh-in, as the day card's last row. */
function WeightRow({ weighIn, onLog }: { weighIn?: WeighIn; onLog: () => void }) {
  return (
    <View>
      <View className="border-t border-line" />
      <View className="flex-row flex-wrap items-center justify-between gap-x-grid-2 pt-grid-1">
        {weighIn ? (
          <>
            <View
              accessible
              accessibilityLabel={`Weight today, ${spokenKg(weighIn.kg)}`}
              className="min-w-name flex-1 flex-row flex-wrap items-baseline justify-between gap-x-grid-2"
            >
              <Text className="font-language text-body text-ink">Weight</Text>
              <Text className={`text-body ${FIGURE_SET.weighed}`}>{kg(weighIn.kg)}</Text>
            </View>
            <TextAction label="Edit" spoken="Edit today’s weight" onPress={onLog} />
          </>
        ) : (
          <>
            <Text className="font-language text-body text-ink-mid">No weight logged today</Text>
            <TextAction label="Log weight" onPress={onLog} />
          </>
        )}
      </View>
    </View>
  );
}

function DayHeading({ day, count, totals }: { day: string; count: number; totals: DayTotals }) {
  const { count: entries, calories, caloriesKind, spoken } = tallyWords(count, totals);
  return (
    <ListHeading title={`Today · ${dayWords(day)}`} icon={HEADING_ICON.day}>
      <Text accessibilityLabel={spoken} className="font-language text-label text-ink-mid">
        {`${entries} · `}
        <Text className={FIGURE_SET[caloriesKind]}>{calories}</Text>
      </Text>
    </ListHeading>
  );
}

/** How many entries are shown before the rest are asked for. */
const LAST = 3;

/** What is logged for tomorrow, under today's entries. */
function Tomorrow({ today }: { today: string }) {
  const store = useEntryStore();
  const day = daysAfter(today, 1);
  const list = useCallback(() => store.listOn(day), [store, day]);
  const { found, readAgain } = useReading(list);
  const [all, setAll] = useState(false);
  const deletion = useDelete<LoggedEntry>({
    title: 'Delete this entry?',
    message: (entry) =>
      `${shownName(entry.name)}, ${entryFigures(entry).shown} will be removed, and that day’s totals re-derive without it.`,
    remove: ({ id }) => store.delete(id),
    failed: 'Could not delete entry',
    onDeleted: readAgain,
  });
  if (found === 'unreadable') {
    return (
      <View className="pt-grid-2">
        <Unreadable words="Couldn’t load tomorrow’s entries" onRetry={() => void readAgain()} />
      </View>
    );
  }
  if (!Array.isArray(found) || found.length === 0) return null;
  const { count, calories, caloriesKind, spoken } = tallyWords(found.length, totalsOf(found));
  const shown = all ? found : found.slice(-LAST);
  const asksForRest = found.length > LAST;
  return (
    <View className="pt-grid-2">
      <ListHeading title={`Tomorrow · ${dayWords(day)}`} icon={HEADING_ICON.tomorrow}>
        <Text accessibilityLabel={spoken} className="font-language text-label text-ink-mid">
          {`${count} · `}
          <Text className={FIGURE_SET[caloriesKind]}>{calories}</Text>
        </Text>
      </ListHeading>
      {shown.map((entry, index) => {
        const name = shownName(entry.name);
        return (
          <CardSlice key={entry.id} first={false} last={index === shown.length - 1 && !asksForRest}>
            {index > 0 ? <Hairline /> : null}
            <DeletableRow
              onDelete={() => void deletion.begin(entry)}
              fault={entry.id === deletion.fault?.id ? deletion.fault.why : undefined}
            >
              <Row
                name={name}
                {...entryWords(name, entry)}
                onDelete={() => void deletion.begin(entry)}
              />
            </DeletableRow>
          </CardSlice>
        );
      })}
      {asksForRest ? (
        <CardSlice first={false} last>
          <Hairline />
          <ShowAll
            label={all ? 'Show less' : `Show all ${found.length}`}
            opens={all ? 'up' : 'down'}
            onPress={() => setAll(!all)}
          />
        </CardSlice>
      ) : null}
    </View>
  );
}

export default function Today() {
  const router = useRouter();
  const store = useEntryStore();
  const day = useToday();
  const list = useCallback(() => store.listOn(day), [store, day]);
  const { found, readAgain } = useReading(list);
  const { weighIns, readAgain: readWeighInsAgain } = useWeighIns();
  const { profile } = useProfile();
  const { reviews, readAgain: readReviewsAgain } = useReviews();
  // The review this day is held to: the latest dated on or before it.
  const heldTo = Array.isArray(reviews) ? reviewFor(reviews, day) : undefined;
  // What the review this day stands on changed, told above the day card.
  const { closed: closedCards, close: closeCard } = useClosedCards();
  // Not before the closings are read, or a closed card shows for a moment.
  const changed =
    Array.isArray(reviews) && Array.isArray(closedCards)
      ? targetsChanged(reviews, day, closedCards)
      : undefined;
  const { goal } = useGoal();
  const reviewing = useReviewingStore();
  // Catch-up: Today reading its day runs the review due on it, if one is, once its reviews are read
  // and there is one to catch up from. One that fails has changed nothing, and is tried again when the
  // app is next used; Today says what it could not read itself.
  const reviewed = Array.isArray(reviews) && reviews.length > 0;
  useEffect(() => {
    if (reviewed) reviewing.catchUp(day).catch(() => {});
  }, [reviewing, day, reviewed]);
  // A running Goal whose whole deficit would take today's budget under the floor: it is reduced.
  const running = Array.isArray(goal) ? goal[0] : undefined;
  const reduced = heldTo !== undefined && isReduced(running, heldTo.maintenanceKcal);
  const weighedToday = Array.isArray(weighIns) ? weighInOn(weighIns, day) : undefined;
  // Switching to maintenance from the reached card; a failure is said on the card.
  const [switchFailed, setSwitchFailed] = useState(false);
  const maintain = async () => {
    setSwitchFailed(false);
    try {
      await reviewing.switchToMaintenance(day);
    } catch {
      setSwitchFailed(true);
    }
  };
  // Maintenance Mode (CONTEXT.md), judged only once both Goal readings are in.
  const { past } = usePastGoals();
  const maintaining =
    Array.isArray(goal) && Array.isArray(past) && maintenanceSince(goal[0], past) !== undefined;
  const trendKg = maintaining && Array.isArray(weighIns) ? trendWeight(weighIns) : undefined;
  // Where the trend stands on the running Goal, told in the day card's last row.
  const progress =
    running && Array.isArray(weighIns) ? goalProgress(running, weighIns, day) : undefined;
  // An entry can be written after the user has come here from its form.
  const [logged] = useLogged();
  const navigation = useNavigation();
  const readIt = useEffectEvent(() => {
    if (navigation.isFocused()) void readAgain();
  });
  useEffect(() => {
    if (logged) readIt();
  }, [logged]);
  const deletion = useDelete<LoggedEntry>({
    title: 'Delete this entry?',
    message: (entry) =>
      `${shownName(entry.name)}, ${entryFigures(entry).shown} will be removed, and that day’s totals re-derive without it.`,
    remove: ({ id }) => store.delete(id),
    failed: 'Could not delete entry',
    onDeleted: readAgain,
  });
  const listed = Array.isArray(found) ? found : [];
  const totals = totalsOf(listed);
  // The day all of which was asked for, and no other day.
  const [allOf, setAllOf] = useState<string>();
  const all = allOf === day;
  const setAll = (asked: boolean) => setAllOf(asked ? day : undefined);
  const shown = all ? listed : listed.slice(-LAST);
  const asksForRest = listed.length > LAST;
  const faultInView = useFailedInView(shown, deletion.fault);
  const weightRow =
    weighIns === 'unreadable' ? (
      <Unreadable words="Couldn’t load your weight" onRetry={readWeighInsAgain} />
    ) : Array.isArray(weighIns) ? (
      <WeightRow weighIn={weighedToday} onLog={() => router.navigate('/log-weight')} />
    ) : null;
  const dayHeading =
    listed.length > 0 ? <DayHeading day={day} count={listed.length} totals={totals} /> : null;
  return (
    <FlatList
      {...faultInView.list}
      // iOS's large title follows the scroll only with the insets its bars ask for.
      contentInsetAdjustmentBehavior="automatic"
      data={shown}
      ListFooterComponent={
        <>
          {asksForRest ? (
            <CardSlice first={false} last>
              <Hairline />
              <ShowAll
                label={all ? 'Show less' : `Show all ${listed.length}`}
                opens={all ? 'up' : 'down'}
                onPress={() => setAll(!all)}
              />
            </CardSlice>
          ) : null}
          {/* Under today's, so read after it. */}
          {found === 'unread' ? null : <Tomorrow today={day} />}
        </>
      }
      keyExtractor={({ id }) => String(id)}
      renderItem={({ item, index }) => {
        const name = shownName(item.name);
        const words = entryWords(name, item);
        return (
          // The day's heading begins the card.
          <CardSlice first={false} last={index === shown.length - 1 && !asksForRest}>
            <DeletableRow
              ref={item.id === deletion.fault?.id ? faultInView.row : undefined}
              onDelete={() => void deletion.begin(item)}
              fault={item.id === deletion.fault?.id ? deletion.fault.why : undefined}
            >
              <Row name={name} {...words} onDelete={() => void deletion.begin(item)} />
            </DeletableRow>
          </CardSlice>
        );
      }}
      contentContainerClassName="px-page py-grid-2"
      ItemSeparatorComponent={Hairline}
      ListEmptyComponent={
        Array.isArray(found) ? (
          <EmptyLine
            words="Log a weighed food, or an estimate."
            action="Log"
            onAction={() => router.navigate('/log')}
          />
        ) : undefined
      }
      ListHeaderComponent={
        // The day's heading is the entries' card's first row, so the room below is only for an empty day.
        <View className={`gap-grid-2 ${dayHeading ? '' : 'pb-grid-1'}`}>
          {found === 'unreadable' ? (
            <Unreadable words="Couldn’t load today’s summary" onRetry={readAgain} />
          ) : null}
          {reviews === 'unreadable' ? (
            <Unreadable words="Couldn’t load your targets" onRetry={readReviewsAgain} />
          ) : null}
          {Array.isArray(profile) && Array.isArray(weighIns) ? (
            <SetupLine
              missing={missingForSetup(profile[0], weighIns)}
              noBudget={Array.isArray(reviews) && givesNoBudget(profile[0], weighIns, day, reviews)}
              onProfile={() => router.navigate('/profile')}
              onWeighIn={() => router.navigate('/log-weight')}
            />
          ) : null}
          {/* First of the cards above the day: it asks for a choice. */}
          {running?.reachedOn ? (
            <ReachedCard
              targetKg={running.targetKg}
              onMaintain={() => void maintain()}
              onLower={() => router.navigate('/goal')}
              failed={switchFailed}
            />
          ) : null}
          {changed ? (
            <ChangedCard
              changed={changed}
              onSee={() => router.navigate('/progress')}
              onClose={() => void closeCard(changed.day)}
            />
          ) : null}
          {/* It speaks of the budget below, so it stands only where the ring does. */}
          {reduced && Array.isArray(found) ? (
            <ReducedCard onEase={() => router.navigate('/profile')} />
          ) : null}
          {/* Not before the targets are read, or a day held to one shows first as one without. */}
          {Array.isArray(found) && reviews !== 'unread' ? (
            heldTo ? (
              <RingCard totals={totals} count={listed.length} review={heldTo}>
                {weightRow}
                {maintaining && trendKg !== undefined && Array.isArray(weighIns) ? (
                  <MaintainingRow
                    trendKg={trendKg}
                    drift={drift(observedRate(weighIns, day))}
                    onPress={() => router.navigate('/progress')}
                  />
                ) : null}
                {progress ? (
                  <GoalRow
                    progress={progress}
                    reachedKg={running?.reachedOn ? running.targetKg : undefined}
                    onPress={() => router.navigate('/progress')}
                  />
                ) : null}
              </RingCard>
            ) : (
              <Totals totals={totals} count={listed.length}>
                {weightRow}
              </Totals>
            )
          ) : null}
          {dayHeading}
        </View>
      }
    />
  );
}
