import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, FlatList, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { HEADING_ICON, ListHeading } from '@/components/CardHeading';
import { CardSlice } from '@/components/CardSlice';
import { entryFigures } from '@/components/entryWords';
import { FilterField } from '@/components/FilterField';
import { filterWords } from '@/components/filterWords';
import { FormHeader } from '@/components/FormHeader';
import { FrequentTile } from '@/components/FrequentTile';
import { FoodRow } from '@/components/FoodRow';
import { FoodsNotice } from '@/components/FoodsNotice';
import { NothingFound } from '@/components/NothingFound';
import { Hairline } from '@/components/Hairline';
import { useLogged, type Logged } from '@/components/LoggedContext';
import { VALID_SIGN } from '@/components/signs';
import { Text } from '@/components/Text';
import { Unreadable } from '@/components/Unreadable';
import { useTint } from '@/components/useTint';
import { useUnderBar } from '@/components/useUnderBar';
import { logDayOf } from '@/domain/day';
import type { Food } from '@/domain/food';
import { narrowFoods } from '@/domain/foodFilter';
import { frequentWindow, rankFrequent } from '@/domain/frequent';
import { shownName } from '@/domain/shownName';
import { useToday } from '@/lifecycle/useToday';
import { useEntryStore } from '@/storage/EntryStoreContext';
import { useFoods } from '@/storage/useFoods';
import { useReading } from '@/storage/useReading';

function LoggedLine({ logged: { name, entry } }: { logged: Logged }) {
  const today = useToday();
  const title = `${logDayOf(entry.day, today) === 'tomorrow' ? 'Logged for tomorrow' : 'Logged'}: ${shownName(name)}`;
  const words = entryFigures(entry);
  const spoken = `${title}, ${words.spoken}`;
  const tint = useTint();
  // Android announces a live region as it changes, and iOS has none.
  useEffect(() => {
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(spoken);
  }, [spoken]);
  return (
    <View
      accessible
      accessibilityLabel={spoken}
      accessibilityLiveRegion="polite"
      className="flex-row items-center gap-grid-2 rounded-card bg-surface p-grid-2"
    >
      <SymbolView name={VALID_SIGN} size={22} tintColor={tint.valid} />
      <View className="flex-1">
        <Text className="font-language-bold text-body text-ink">{title}</Text>
        <Text className="font-language text-label text-ink-mid">{words.shown}</Text>
      </View>
    </View>
  );
}

export default function Log() {
  const router = useRouter();
  const under = useUnderBar();
  const { bottom } = useSafeAreaInsets();
  const { foods, readAgain } = useFoods();
  const [query, setQuery] = useState('');
  const kept = Array.isArray(foods) ? foods : [];
  // A filter, and words that it matched nothing, only where there is a food to narrow.
  const narrowable = kept.length > 0;
  const listed = narrowFoods(kept, query);
  const words = filterWords(query);
  const entries = useEntryStore();
  const today = useToday();
  const tally = useCallback(() => {
    const { from, to } = frequentWindow(today);
    return entries.tallyWeighedBetween(from, to);
  }, [entries, today]);
  const { found: tallies, readAgain: readTalliesAgain } = useReading(tally);
  const frequent = Array.isArray(tallies)
    ? rankFrequent(tallies).flatMap((id) => kept.filter((food) => food.id === id))
    : [];
  const [logged, setLogged] = useLogged();
  // Once the sheet is gone, rather than on focus: a food's form opens over Log, and Log is not left
  // by it.
  useEffect(() => () => setLogged(undefined), [setLogged]);
  // The line is at the top of the page, which can be out of view of the food that was pressed.
  const list = useRef<ComponentRef<typeof FlatList<Food>>>(null);
  useEffect(() => {
    if (logged) list.current?.scrollToOffset({ offset: 0, animated: false });
  }, [logged]);
  const openForm = (id: number) => {
    // Not `push`, which opens a second form over the first when it is pressed twice.
    router.navigate({ pathname: '/log-food', params: { id } });
  };
  return (
    // iOS's sheet bar is glass over the page, so the page starts below it there; Android's bar is
    // above the page already. The list's top is then its offset 0, where a logged entry scrolls it:
    // with the insets iOS asks for instead, offset 0 left the Logged line hidden under the bar (the
    // user's word, 30 November 2026: "start Log's page below the bar on iOS").
    <View className="flex-1" style={{ paddingTop: under }}>
      {/* DESIGN.md, Navigation: the sheet is presented as a form is, its X closing it to Today. */}
      {/* Not `back`: a link can open the sheet with no Today beneath it. */}
      <FormHeader title="Log" onCancel={() => router.dismissTo('/')} />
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
            <FoodRow food={item} onLog={() => openForm(item.id)} />
          </CardSlice>
        )}
        contentContainerClassName="px-page py-grid-2"
        // The sheet reaches the screen's foot, where no tab bar stands now: the last food stood 21px
        // under Android's navigation bar. It ends clear of it, by grid-2.
        ListFooterComponent={<View style={{ height: bottom }} />}
        ItemSeparatorComponent={Hairline}
        ListEmptyComponent={
          <View className="pt-grid-2">
            {narrowable ? (
              <NothingFound words={words.nothingFound} />
            ) : (
              <FoodsNotice foods={foods} readAgain={readAgain} />
            )}
          </View>
        }
        ListHeaderComponent={
          <View className="gap-grid-2">
            {logged ? <LoggedLine logged={logged} /> : null}
            {narrowable ? (
              <FilterField label="Filter foods" query={query} onChange={setQuery} />
            ) : null}
            <Button
              label="Log an estimate instead"
              onPress={() => router.navigate('/log-estimate')}
              secondary
            />
            {/* Gone while filtering, so that only matching foods show. */}
            {query.trim() ? null : tallies === 'unreadable' ? (
              <Unreadable
                words="Couldn’t load your frequent foods"
                onRetry={() => void readTalliesAgain()}
              />
            ) : narrowable && Array.isArray(tallies) && frequent.length === 0 ? (
              <Text className="font-language text-body text-ink-mid">
                Nothing logged in the last 30 days, so there is no rotation to show yet.
              </Text>
            ) : frequent.length > 0 ? (
              <View className="gap-grid-1">
                <Text accessibilityRole="header" className="font-language-bold text-body text-ink">
                  Frequent foods
                </Text>
                {/* One row of tiles, scrolled sideways to the screen's edge (DESIGN.md, Lists and rows). */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  className="-mx-page"
                  contentContainerClassName="gap-grid-1 px-page"
                >
                  {frequent.map((food) => (
                    <FrequentTile key={food.id} food={food} onLog={() => openForm(food.id)} />
                  ))}
                </ScrollView>
              </View>
            ) : null}
            {listed.length > 0 ? (
              <ListHeading title={words.heading} icon={HEADING_ICON.foods} />
            ) : null}
          </View>
        }
      />
    </View>
  );
}
