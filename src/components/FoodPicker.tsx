import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HEADING_ICON, ListHeading } from '@/components/CardHeading';
import { CardSlice } from '@/components/CardSlice';
import { FilterField } from '@/components/FilterField';
import { filterWords } from '@/components/filterWords';
import { FormHeader } from '@/components/FormHeader';
import { FoodRow } from '@/components/FoodRow';
import { FoodsNotice } from '@/components/FoodsNotice';
import { FrequentFoods } from '@/components/FrequentFoods';
import { Hairline } from '@/components/Hairline';
import { NothingFound } from '@/components/NothingFound';
import { TagChips } from '@/components/TagChips';
import { useUnderBar } from '@/components/useUnderBar';
import { COMMON_FOODS, offeredCommonFoods } from '@/domain/commonFood';
import type { Food } from '@/domain/food';
import { logFilter } from '@/domain/foodFilter';
import { frequentFoods, frequentWindow, nothingLogged } from '@/domain/frequent';
import { tagsCarried } from '@/domain/tag';
import { useToday } from '@/lifecycle/useToday';
import { useEntryStore } from '@/storage/EntryStoreContext';
import { useFoods } from '@/storage/useFoods';
import { useReading } from '@/storage/useReading';

/**
 * Log's own list of Foods, as a sheet's page: Frequent foods, the filter, the Tag chips and the foods
 * in order of name (DESIGN.md, *Lists and rows*). Log and *Add ingredient* are both this, each with
 * what it does with the food that is pressed.
 */
export function FoodPicker({
  title,
  onCancel,
  onPick,
  onPickCommon,
  verb,
  before,
  afterFilter,
  scrollToTopOn,
  leaveOut,
}: {
  /** The sheet's bar. */
  title: string;
  onCancel: () => void;
  onPick: (id: number) => void;
  /** What pressing a Common food does, by its AFCD key. */
  onPickCommon?: (key: string) => void;
  /** What pressing a food does, said first to a screen reader: *Log* by default, *Add* for a Recipe. */
  verb?: string;
  /** At the very top of the list: Log's line saying what was just logged. */
  before?: ReactNode;
  /** Under the filter: Log's way to an estimate. */
  afterFilter?: ReactNode;
  /** When this is truthy and changes, the list is scrolled to its top. */
  scrollToTopOn?: unknown;
  /** Foods not offered here, from the list and Frequent foods alike: a weighed Recipe's on Add ingredient. */
  leaveOut?: ReadonlySet<number>;
}) {
  const under = useUnderBar();
  const { bottom } = useSafeAreaInsets();
  const { foods, readAgain } = useFoods();
  const [query, setQuery] = useState('');
  const kept = (Array.isArray(foods) ? foods : []).filter(({ id }) => !leaveOut?.has(id));
  // A filter, and words that it matched nothing, only where there is a food to narrow.
  const narrowable = kept.length > 0;
  const tags = tagsCarried(kept);
  const [tagId, setTagId] = useState<number>();
  const { filtering, listed, tag } = logFilter(kept, query, tagId);
  const words = filterWords(query, tag?.name);
  // Only where a Common food pressed has somewhere to go.
  const common = onPickCommon ? offeredCommonFoods(COMMON_FOODS, query, tag?.id) : [];
  const entries = useEntryStore();
  const today = useToday();
  const tally = useCallback(() => {
    const { from, to } = frequentWindow(today);
    return entries.tallyWeighedBetween(from, to);
  }, [entries, today]);
  const { found: tallies, readAgain: readTalliesAgain } = useReading(tally);
  const frequent = Array.isArray(tallies) ? frequentFoods(tallies, kept) : [];
  // The line is at the top of the page, which can be out of view of the food that was pressed.
  const list = useRef<ComponentRef<typeof FlatList<Food>>>(null);
  useEffect(() => {
    if (scrollToTopOn) list.current?.scrollToOffset({ offset: 0, animated: false });
  }, [scrollToTopOn]);
  return (
    // iOS's sheet bar is glass over the page, so the page starts below it there; Android's bar is
    // above the page already. The list's top is then its offset 0, where a logged entry scrolls it:
    // with the insets iOS asks for instead, offset 0 left the Logged line hidden under the bar (the
    // user's word, 30 November 2026: "start Log's page below the bar on iOS").
    <View className="flex-1" style={{ paddingTop: under }}>
      <FormHeader title={title} onCancel={onCancel} />
      <FlatList
        ref={list}
        // With the filter's keyboard up, a press on a food, the X or the estimate's button acts at once,
        // rather than only closing the keyboard.
        keyboardShouldPersistTaps="handled"
        data={listed}
        keyExtractor={({ id }) => String(id)}
        renderItem={({ item, index }) => (
          // The heading begins the card.
          <CardSlice first={false} last={index === listed.length - 1}>
            <FoodRow food={item} onLog={() => onPick(item.id)} verb={verb} />
          </CardSlice>
        )}
        contentContainerClassName="px-page py-grid-2"
        // The sheet reaches the screen's foot, where no tab bar stands now: the last food stood 21px
        // under Android's navigation bar. It ends clear of it, by grid-2.
        ListFooterComponent={
          <View style={{ paddingBottom: bottom }}>
            {/* Below the user's own Foods, in a card of its own (DESIGN.md, *Lists and rows*). */}
            {common.length > 0 ? (
              <View className="pt-grid-2">
                {/* The card's surface stands behind its slices: laid out at fractional heights, they
                    left a pixel of ground between two of them, which a FlatList's rows do not. */}
                <View className="rounded-card bg-surface">
                  <ListHeading title="Common foods" icon={HEADING_ICON.common} />
                  {common.map((food, index) => (
                    <CardSlice key={food.key} first={false} last={index === common.length - 1}>
                      {index > 0 ? <Hairline /> : null}
                      <FoodRow food={food} onLog={() => onPickCommon?.(food.key)} verb={verb} />
                    </CardSlice>
                  ))}
                </View>
              </View>
            ) : null}
          </View>
        }
        ItemSeparatorComponent={Hairline}
        ListEmptyComponent={
          <View className="pt-grid-2">
            {/* Nothing found only where the catalog offers nothing either. */}
            {narrowable ? (
              common.length > 0 ? null : (
                <NothingFound words={words.nothingFound} />
              )
            ) : (
              <FoodsNotice foods={foods} readAgain={readAgain} />
            )}
          </View>
        }
        ListHeaderComponent={
          <View className="gap-grid-2">
            {before}
            {narrowable ? (
              <FilterField label="Filter foods" query={query} onChange={setQuery} />
            ) : null}
            {afterFilter}
            <TagChips tags={tags} chosen={tag?.id} onChoose={setTagId} />
            {/* Gone while filtering or a Tag is chosen, so that only matching foods show. */}
            {filtering ? null : (
              <FrequentFoods
                frequent={frequent}
                // An empty catalog can have no rotation: its dead end stands alone.
                unreadable={narrowable && tallies === 'unreadable'}
                nothingLogged={narrowable && Array.isArray(tallies) && nothingLogged(tallies)}
                onLog={onPick}
                verb={verb}
                onRetry={() => void readTalliesAgain()}
              />
            )}
            {listed.length > 0 ? (
              <ListHeading title={words.heading} icon={HEADING_ICON.foods} />
            ) : null}
          </View>
        }
      />
    </View>
  );
}
