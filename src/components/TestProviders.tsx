import { useMemo, useState, type ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { ProductLookupProvider } from '@/device/ProductLookupContext';
import { ScannerProvider } from '@/device/ScannerContext';
import { ScriptedProductLookup } from '@/device/ScriptedProductLookup';
import { ScriptedScanner } from '@/device/ScriptedScanner';
import { ClockProvider } from '@/lifecycle/ClockContext';
import { ScriptedClock } from '@/lifecycle/ScriptedClock';
import { ChangedCardStoreProvider } from '@/storage/ChangedCardStoreContext';
import { EntryStoreProvider } from '@/storage/EntryStoreContext';
import { InMemoryChangedCardStore } from '@/storage/InMemoryChangedCardStore';
import { FoodStoreProvider } from '@/storage/FoodStoreContext';
import { GoalStoreProvider } from '@/storage/GoalStoreContext';
import { InMemoryEntryStore } from '@/storage/InMemoryEntryStore';
import { InMemoryFoodStore } from '@/storage/InMemoryFoodStore';
import { InMemoryGoalStore } from '@/storage/InMemoryGoalStore';
import { InMemoryProfileStore } from '@/storage/InMemoryProfileStore';
import { InMemoryRecipeStore } from '@/storage/InMemoryRecipeStore';
import { RecipeStoreProvider } from '@/storage/RecipeStoreContext';
import { InMemoryReviewingStore } from '@/storage/InMemoryReviewingStore';
import { InMemoryReviewStore } from '@/storage/InMemoryReviewStore';
import { InMemoryTagStore } from '@/storage/InMemoryTagStore';
import { InMemoryWeighInStore } from '@/storage/InMemoryWeighInStore';
import type { ProfileStore } from '@/storage/ProfileStore';
import { ProfileStoreProvider } from '@/storage/ProfileStoreContext';
import { ReviewingStoreProvider } from '@/storage/ReviewingStoreContext';
import { ReviewStoreProvider } from '@/storage/ReviewStoreContext';
import { TagStoreProvider } from '@/storage/TagStoreContext';
import { WeighInStoreProvider } from '@/storage/WeighInStoreContext';

import { AskProvider } from './AskContext';
import { LoggedProvider } from './LoggedContext';
import { ScriptedAsk } from './ScriptedAsk';

/**
 * For screen tests: the providers the root layout gives every screen, over the fakes. Each has a
 * quiet default (a clock nobody moves, a store with nothing in it), so a test names only what it is
 * about.
 */
export function TestProviders({
  clock,
  foods,
  recipes,
  entries,
  profile,
  storedProfile,
  weighIns,
  reviews,
  goals,
  changedCards,
  ask,
  scanner,
  products,
  children,
}: {
  clock?: ScriptedClock;
  foods?: InMemoryFoodStore;
  recipes?: InMemoryRecipeStore;
  entries?: InMemoryEntryStore;
  profile?: InMemoryProfileStore;
  /** The phone's own store of the profile, which screens read in place of the fake's; reviews still read the fake. */
  storedProfile?: ProfileStore;
  weighIns?: InMemoryWeighInStore;
  reviews?: InMemoryReviewStore;
  goals?: InMemoryGoalStore;
  changedCards?: InMemoryChangedCardStore;
  ask?: ScriptedAsk;
  scanner?: ScriptedScanner;
  products?: ScriptedProductLookup;
  children: ReactNode;
}) {
  const [quietClock] = useState(() => new ScriptedClock());
  const [noFoods] = useState(() => new InMemoryFoodStore());
  const [noEntries] = useState(() => new InMemoryEntryStore());
  const [noProfile] = useState(() => new InMemoryProfileStore());
  const [noWeighIns] = useState(() => new InMemoryWeighInStore());
  const [noReviews] = useState(() => new InMemoryReviewStore());
  const [noGoal] = useState(() => new InMemoryGoalStore());
  const [noClosedCards] = useState(() => new InMemoryChangedCardStore());
  const [unanswered] = useState(() => new ScriptedAsk());
  const [noScan] = useState(() => new ScriptedScanner());
  const [nobodyKnows] = useState(() => new ScriptedProductLookup());
  // Over the foods' Tags, as the phone's two stores are tables of one database.
  const tagStore = useMemo(() => new InMemoryTagStore(foods ?? noFoods), [foods, noFoods]);
  // Over the foods its Ingredients are of, as the phone's two stores are tables of one database.
  const recipeStore = useMemo(
    () => recipes ?? new InMemoryRecipeStore(foods ?? noFoods),
    [recipes, foods, noFoods],
  );
  // An Entry takes its Food's name now: the phone's two stores are tables of one database.
  (entries ?? noEntries).namesFrom(() => (foods ?? noFoods).kept());
  const tables = {
    profile: profile ?? noProfile,
    weighIns: weighIns ?? noWeighIns,
    reviews: reviews ?? noReviews,
    goals: goals ?? noGoal,
    entries: entries ?? noEntries,
  };
  // The saves that make a review due write to those same stores, as the phone's do.
  const [reviewing] = useState(() => new InMemoryReviewingStore(tables));
  return (
    <ClockProvider clock={clock ?? quietClock}>
      <FoodStoreProvider store={foods ?? noFoods}>
        <TagStoreProvider store={tagStore}>
          <EntryStoreProvider store={entries ?? noEntries}>
            <ProfileStoreProvider store={storedProfile ?? tables.profile}>
              <WeighInStoreProvider store={tables.weighIns}>
                <ReviewStoreProvider store={tables.reviews}>
                  <GoalStoreProvider store={tables.goals}>
                    <ReviewingStoreProvider store={reviewing}>
                      <ChangedCardStoreProvider store={changedCards ?? noClosedCards}>
                        <AskProvider ask={ask ?? unanswered}>
                          <ScannerProvider scanner={scanner ?? noScan}>
                            <ProductLookupProvider products={products ?? nobodyKnows}>
                              <LoggedProvider>
                                {/* The root's, as `app/_layout.tsx` gives it: a swipe is seen only under it. */}
                                <GestureHandlerRootView style={{ flex: 1 }}>
                                  <RecipeStoreProvider store={recipeStore}>
                                    {children}
                                  </RecipeStoreProvider>
                                </GestureHandlerRootView>
                              </LoggedProvider>
                            </ProductLookupProvider>
                          </ScannerProvider>
                        </AskProvider>
                      </ChangedCardStoreProvider>
                    </ReviewingStoreProvider>
                  </GoalStoreProvider>
                </ReviewStoreProvider>
              </WeighInStoreProvider>
            </ProfileStoreProvider>
          </EntryStoreProvider>
        </TagStoreProvider>
      </FoodStoreProvider>
    </ClockProvider>
  );
}
