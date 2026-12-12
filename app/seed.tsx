import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';

import { ADAPTIVE_WINDOW_DAYS } from '@/domain/adaptive';
import { daysBefore } from '@/domain/day';
import { estimatedEntry } from '@/domain/entry';
import { useClock } from '@/lifecycle/ClockContext';
import { dayAt } from '@/lifecycle/dayAt';
import { useEntryStore } from '@/storage/EntryStoreContext';
import { useFoodStore } from '@/storage/FoodStoreContext';
import { useReviewingStore } from '@/storage/ReviewingStoreContext';

/** The details a seeded Setup is completed with: a man of 181 cm, born 14 March 1984. */
const DETAILS = { sex: 'male', born: '1984-03-14', heightCm: 181, countsCalories: true } as const;

/**
 * Test data for a flow or a walk-through, by a link in a development build, kept through the app's own
 * stores, then shows Today. A release build sends the link to Today (the root layout), so nothing here
 * ships.
 *
 * - `foods=12`: that many sample foods, named in order (*Sample 01*, *Sample 02*, …).
 * - `barcoded=5711953068881`: Skyr (11 g protein, 4 g carbohydrate, no fat) carrying that barcode.
 * - `setupWeekAgo=82`: Setup completed seven days ago with a weigh-in of that many kg, so that day has
 *   the first review; with `weighToday=90`, a weigh-in today as well; with `goal=78`, a Goal set
 *   that day from its weigh-in down to that many kg at 0.5 kg a week.
 * - `heldForWeighIn=82`: Setup completed 21 days ago with a weigh-in of that many kg, and an estimate
 *   of 2400 kcal on each day of the Adaptive Window before today, so Today's catch-up holds the
 *   budget for want of a weigh-in.
 */
export default function Seed() {
  const router = useRouter();
  const store = useFoodStore();
  const reviewing = useReviewingStore();
  const clock = useClock();
  const entries = useEntryStore();
  const { foods, barcoded, setupWeekAgo, weighToday, heldForWeighIn, goal } = useLocalSearchParams<{
    foods?: string;
    barcoded?: string;
    setupWeekAgo?: string;
    weighToday?: string;
    heldForWeighIn?: string;
    goal?: string;
  }>();
  useEffect(() => {
    void (async () => {
      for (let n = 1; n <= Number(foods); n++) {
        await store.add({
          name: `Sample ${String(n).padStart(2, '0')}`,
          macros: { protein: 10, carbohydrate: 20, fat: 5 },
        });
      }
      if (barcoded !== undefined) {
        await store.add({
          name: 'Skyr',
          macros: { protein: 11, carbohydrate: 4, fat: 0 },
          barcode: barcoded,
        });
      }
      const today = dayAt(clock, clock.now());
      if (heldForWeighIn !== undefined) {
        // The fortnight first: a Today already open catches up as soon as Setup completes, and on
        // the emulator it held for a thin log when the entries came after.
        for (let n = 1; n <= ADAPTIVE_WINDOW_DAYS; n++) {
          const day = daysBefore(today, n);
          await entries.add(estimatedEntry({ label: 'Seeded day', calories: 2400 }, day));
        }
        const setUpOn = daysBefore(today, 21);
        await reviewing.saveProfile(DETAILS, setUpOn);
        await reviewing.saveWeighIn({ day: setUpOn, kg: Number(heldForWeighIn) }, setUpOn);
      }
      if (setupWeekAgo !== undefined) {
        // Today's weigh-in first: a Today already open catches up as soon as the first review is
        // kept, and one caught up before today's weigh-in tells no change (#452).
        if (weighToday !== undefined) {
          await reviewing.saveWeighIn({ day: today, kg: Number(weighToday) }, today);
        }
        const weekAgo = daysBefore(today, 7);
        await reviewing.saveProfile(DETAILS, weekAgo);
        await reviewing.saveWeighIn({ day: weekAgo, kg: Number(setupWeekAgo) }, weekAgo);
        if (goal !== undefined) {
          await reviewing.saveGoal({
            setOn: weekAgo,
            startKg: Number(setupWeekAgo),
            targetKg: Number(goal),
            rateKgPerWeek: 0.5,
          });
        }
      }
      router.dismissTo('/');
    })();
  }, [
    store,
    reviewing,
    entries,
    clock,
    foods,
    barcoded,
    setupWeekAgo,
    weighToday,
    heldForWeighIn,
    goal,
    router,
  ]);
  return null;
}
