// THROWAWAY: the Log sheet with frequent foods, a filter and tag chips; tags on Foods' rows. See
// app/prototype/NOTES.md.
import { Stack, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Button } from '@/components/Button';
import { HEADING_ICON, ListHeading } from '@/components/CardHeading';
import { FoodRow } from '@/components/FoodRow';
import { grams, kcal } from '@/components/figures';
import { Hairline } from '@/components/Hairline';
import { Input } from '@/components/Input';
import { usePagePresentation } from '@/components/PageStack';
import { Text } from '@/components/Text';
import { useRipple } from '@/components/useRipple';
import { useTint } from '@/components/useTint';
import { useUnderBar } from '@/components/useUnderBar';
import { caloriesPer100g, type Food } from '@/domain/food';
import { shownName } from '@/domain/shownName';

type Frequent = 'grid' | 'rows' | 'sideways';
type ChipFlow = 'wrap' | 'sideways';
type Filter = 'field' | 'pinned' | 'bar';
type Screen = 'log' | 'foods';
type Tagged = Food & { tagNames: string[] };

const food = (
  id: number,
  name: string,
  protein: number,
  carbohydrate: number,
  fat: number,
  tagNames: string[] = [],
): Tagged => ({ id, name, macros: { protein, carbohydrate, fat }, tagNames });

/** A catalog of about thirty foods someone eats each week, tagged by meal. */
const FOODS: Tagged[] = [
  food(1, 'Apple', 0.3, 11.4, 0.2, ['Snacks']),
  food(2, 'Banana', 1.1, 20.2, 0.3, ['Breakfast', 'Pre-workout', 'Snacks']),
  food(3, 'Basmati rice, cooked', 3.5, 28.7, 0.4, ['Dinner', 'Lunch']),
  food(4, 'Broccoli', 2.8, 4.1, 0.4, ['Dinner']),
  food(5, 'Chicken breast', 31, 0, 3.6, ['Dinner', 'High protein', 'Lunch']),
  food(6, 'Cottage cheese', 11, 3.4, 4.3, ['High protein', 'Snacks']),
  food(7, 'Crème fraîche 18%', 2.8, 3.5, 18, ['Dinner']),
  food(8, 'Dark chocolate 70%', 7.8, 36, 42.6, ['Snacks']),
  food(9, 'Eggs', 12.6, 0.7, 9.5, ['Breakfast', 'High protein']),
  food(10, 'Greek yoghurt', 10, 3.6, 5, ['Breakfast', 'High protein', 'Snacks']),
  food(11, 'Lamb mince', 17, 0, 23, ['Dinner']),
  food(12, 'Milk 1.5%', 3.5, 4.7, 1.5, ['Breakfast', 'Drinks']),
  food(13, 'Oats', 13.5, 58.7, 7, ['Breakfast', 'Pre-workout']),
  food(14, 'Olive oil', 0, 0, 100, ['Dinner']),
  food(15, 'Pasta, cooked', 5.8, 30.9, 0.9, ['Dinner']),
  food(16, 'Peanut butter', 25, 12, 50, ['Breakfast', 'Snacks']),
  food(17, 'Protein shake', 80, 6, 6.5, ['Drinks', 'High protein', 'Pre-workout', 'Snacks']),
  food(18, 'Rye bread', 6.4, 39, 2.5, ['Breakfast', 'Lunch']),
  food(19, 'Salmon fillet', 20, 0, 13, ['Dinner', 'High protein']),
  food(20, 'Skyr', 11, 4, 0.2, ['Breakfast', 'High protein', 'Snacks']),
  food(21, 'Smør', 0.6, 0.6, 82, ['Breakfast', 'Lunch']),
  food(22, 'Sweet potato', 1.6, 17.1, 0.1, ['Dinner']),
  food(23, 'Tuna in water', 25, 0, 1, ['High protein', 'Lunch']),
  food(24, 'Whole milk', 3.4, 4.7, 3.5, ['Drinks']),
];

/** The ten most logged in the last thirty days, as Frequent foods ranks them. */
const FREQUENT = [20, 10, 5, 13, 2, 9, 18, 17, 3, 12].map((id) => FOODS.find((f) => f.id === id)!);
const TAGS = ['Breakfast', 'Dinner', 'Drinks', 'High protein', 'Lunch', 'Pre-workout', 'Snacks'];

const FREQUENT_ICON = { ios: 'star.fill', android: 'star' } as const;
const CHECK = { ios: 'checkmark', android: 'check' } as const;
const SEARCH = { ios: 'magnifyingglass', android: 'search' } as const;
const CLEAR = { ios: 'xmark.circle.fill', android: 'cancel' } as const;

const fold = (s: string) =>
  s
    .trim()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

const per100 = ({ macros }: Food) => `${grams(macros.protein)} protein per ${grams(100)}`;

function BarChips<T extends string>({
  chips,
  chosen,
  onChoose,
}: {
  chips: { value: T; label: string }[];
  chosen: T;
  onChoose: (value: T) => void;
}) {
  return (
    <View className="flex-row flex-wrap gap-1">
      {chips.map(({ label, value }) => (
        <Pressable
          key={value}
          accessibilityRole="button"
          accessibilityState={{ selected: chosen === value }}
          onPress={() => onChoose(value)}
          className={`min-h-target min-w-target items-center justify-center rounded-full border border-ink px-3 ${
            chosen === value ? 'bg-ink' : ''
          }`}
        >
          <Text
            className={`font-language-bold text-label ${chosen === value ? 'text-ground' : 'text-ink'}`}
          >
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/** A tag chip as Add food's (DESIGN.md, *Forms*): `accent` with a tick when chosen, `edge` when not. */
function TagChip({ name, on, onPress }: { name: string; on: boolean; onPress: () => void }) {
  const tint = useTint();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      android_ripple={useRipple(on ? 'on-accent' : 'ink')}
      className={`min-h-target min-w-target flex-row items-center gap-1 rounded-full px-3 ios:active:opacity-60 ${
        on ? 'bg-accent' : 'border border-edge bg-surface'
      }`}
    >
      {on ? <SymbolView name={CHECK} size={14} tintColor={tint['on-accent']} /> : null}
      <Text className={`font-language text-label ${on ? 'text-on-accent' : 'text-ink'}`}>
        {name}
      </Text>
    </Pressable>
  );
}

function TagChips({
  flow,
  chosen,
  onChoose,
}: {
  flow: ChipFlow;
  chosen: string | undefined;
  onChoose: (tag: string | undefined) => void;
}) {
  const chips = [
    <TagChip key="All" name="All" on={chosen === undefined} onPress={() => onChoose(undefined)} />,
    ...TAGS.map((tag) => (
      <TagChip
        key={tag}
        name={tag}
        on={chosen === tag}
        onPress={() => onChoose(chosen === tag ? undefined : tag)}
      />
    )),
  ];
  return flow === 'wrap' ? (
    <View accessibilityLabel="Filter by tag" className="flex-row flex-wrap gap-grid-1">
      {chips}
    </View>
  ) : (
    <ScrollView
      horizontal
      accessibilityLabel="Filter by tag"
      showsHorizontalScrollIndicator={false}
      className="-mx-page"
      contentContainerClassName="gap-grid-1 px-page"
    >
      {chips}
    </ScrollView>
  );
}

function FilterField({ query, onChange }: { query: string; onChange: (q: string) => void }) {
  const tint = useTint();
  return (
    <View className="justify-center">
      <View pointerEvents="none" className="absolute left-3 z-10">
        <SymbolView name={SEARCH} size={18} tintColor={tint['ink-mid']} />
      </View>
      <Input
        accessibilityLabel="Filter foods"
        placeholder="Filter foods"
        value={query}
        onChangeText={onChange}
        autoCorrect={false}
        className="border border-edge bg-surface pl-10 pr-12 font-language text-body"
      />
      {query.trim() ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear filter"
          onPress={() => onChange('')}
          className="absolute right-0 min-h-target min-w-target items-center justify-center"
        >
          <SymbolView name={CLEAR} size={20} tintColor={tint['ink-mid']} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** A frequent food as a tile: its name on up to two lines, its calories and protein per 100 g. */
function Tile({ food, width }: { food: Tagged; width: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Log ${shownName(food.name)}`}
      onPress={() => undefined}
      android_ripple={useRipple('ink')}
      className={`${width} min-h-target min-w-target gap-1 rounded-2xl bg-surface p-grid-2 ios:active:opacity-60`}
    >
      <Text numberOfLines={2} className="font-language-bold text-body text-ink">
        {shownName(food.name)}
      </Text>
      <Text className="font-weighed text-label text-ink">{kcal(caloriesPer100g(food.macros))}</Text>
      <Text className="font-language text-label text-ink-mid">
        {per100({ id: food.id, name: food.name, macros: food.macros })}
      </Text>
    </Pressable>
  );
}

function FrequentFoods({ shape }: { shape: Frequent }) {
  if (shape === 'rows') {
    return (
      <View className="overflow-hidden rounded-card bg-surface">
        <ListHeading title="Frequent foods" icon={FREQUENT_ICON} />
        {FREQUENT.map((f) => (
          <View key={f.id}>
            <Hairline />
            <FoodRow food={{ id: f.id, name: f.name, macros: f.macros }} onLog={() => undefined} />
          </View>
        ))}
      </View>
    );
  }
  return (
    <View className="gap-grid-1">
      <View className="flex-row items-center gap-grid-1 px-grid-1">
        <Text className="font-language-bold text-body text-ink">Frequent foods</Text>
      </View>
      {shape === 'grid' ? (
        <View className="gap-grid-1">
          {[0, 2, 4, 6, 8].map((i) => (
            <View key={i} className="flex-row gap-grid-1">
              {FREQUENT.slice(i, i + 2).map((f) => (
                <Tile key={f.id} food={f} width="flex-1" />
              ))}
            </View>
          ))}
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="-mx-page"
          contentContainerClassName="gap-grid-1 px-page"
        >
          {FREQUENT.map((f) => (
            <Tile key={f.id} food={f} width="w-36" />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

function LogSheet({
  frequent,
  flow,
  filter,
  query,
  setQuery,
}: {
  frequent: Frequent;
  flow: ChipFlow;
  filter: Filter;
  query: string;
  setQuery: (q: string) => void;
}) {
  const [tag, setTag] = useState<string>();
  const filtering = query.trim() !== '' || tag !== undefined;
  const listed = FOODS.filter(
    (f) => fold(f.name).includes(fold(query)) && (!tag || f.tagNames.includes(tag)),
  );
  const q = query.trim();
  const heading = !filtering
    ? 'All foods'
    : !tag
      ? 'Matching foods'
      : q
        ? `${tag} foods matching “${q}”`
        : `${tag} foods`;
  const none = tag ? `No ${tag} foods match “${q}”.` : `No foods match “${q}”.`;
  return (
    <>
      {filter === 'field' ? <FilterField query={query} onChange={setQuery} /> : null}
      <Button label="Log an estimate instead" onPress={() => undefined} secondary />
      <TagChips flow={flow} chosen={tag} onChoose={setTag} />
      {filtering ? null : <FrequentFoods shape={frequent} />}
      <View className="overflow-hidden rounded-card bg-surface">
        <ListHeading title={heading} icon={HEADING_ICON.foods} />
        {listed.length === 0 ? (
          <>
            <Hairline />
            <View className="px-grid-2 py-3">
              <Text className="font-language text-body text-ink-mid">{none}</Text>
            </View>
          </>
        ) : (
          listed.map((f) => (
            <View key={f.id}>
              <Hairline />
              <FoodRow food={f} onLog={() => undefined} />
            </View>
          ))
        )}
      </View>
    </>
  );
}

/** Foods' row with its tags under it: five whole, or four and *+N* for the rest. */
function TaggedRow({ food: f }: { food: Tagged }) {
  const shown = f.tagNames.length > 5 ? f.tagNames.slice(0, 4) : f.tagNames;
  const more = f.tagNames.length - shown.length;
  return (
    <View className="pb-3">
      <FoodRow food={f} />
      {f.tagNames.length > 0 ? (
        <View
          accessibilityLabel={`Tags on ${shownName(f.name)}`}
          className="-mt-3 flex-row flex-wrap gap-1 px-grid-2"
        >
          {shown.map((t) => (
            <View key={t} className="rounded-full bg-surface-lift px-2">
              <Text className="font-language text-label text-ink-mid">{t}</Text>
            </View>
          ))}
          {more > 0 ? (
            <View className="rounded-full border border-edge px-2">
              <Text className="font-language text-label text-ink-mid">{`+${more}`}</Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function FoodsList() {
  const many: Tagged = {
    ...food(25, 'Mixed nuts', 20, 13, 54),
    tagNames: ['Breakfast', 'Drinks', 'High protein', 'Lunch', 'Pre-workout', 'Snacks'],
  };
  const rows = [...FOODS.slice(0, 6), many, ...FOODS.slice(6, 12)];
  return (
    <>
      <Button label="Add food" onPress={() => undefined} />
      <View className="overflow-hidden rounded-card bg-surface">
        {rows.map((f, i) => (
          <View key={f.id}>
            {i > 0 ? <Hairline /> : null}
            <TaggedRow food={f} />
          </View>
        ))}
      </View>
    </>
  );
}

export default function LogSheetPrototype() {
  const params = useLocalSearchParams<{ frequent?: string; screen?: string; filter?: string }>();
  const [frequent, setFrequent] = useState<Frequent>(
    params.frequent === 'rows' || params.frequent === 'sideways' ? params.frequent : 'sideways',
  );
  const [flow, setFlow] = useState<ChipFlow>('sideways');
  const [filter, setFilter] = useState<Filter>(
    params.filter === 'bar' || params.filter === 'pinned' ? params.filter : 'field',
  );
  const [screen, setScreen] = useState<Screen>(params.screen === 'foods' ? 'foods' : 'log');
  const [query, setQuery] = useState('');
  const page = usePagePresentation();
  const under = useUnderBar();
  const pinned = screen === 'log' && filter === 'pinned';
  // One place sets the bar, so the search bar is not cleared by a second `Stack.Screen`.
  const searchBar =
    screen === 'log' && filter === 'bar'
      ? {
          placeholder: 'Filter foods',
          hideWhenScrolling: false,
          autoCapitalize: 'none' as const,
          onChangeText: (e: { nativeEvent: { text: string } }) => setQuery(e.nativeEvent.text),
          onCancelButtonPress: () => setQuery(''),
        }
      : undefined;
  return (
    <>
      <Stack.Screen
        options={
          screen === 'log'
            ? { ...page, title: 'Log', headerSearchBarOptions: searchBar }
            : { ...page, title: 'Foods', headerSearchBarOptions: undefined }
        }
      />
      {pinned ? (
        // As Log's page: iOS's glass bar stands over the page, so what is outside the scroll view
        // starts below it, and the scroll view then takes no inset of its own.
        <View className="bg-ground" style={{ paddingTop: under }}>
          <View className="px-page pt-grid-2">
            <FilterField query={query} onChange={setQuery} />
          </View>
        </View>
      ) : null}
      <ScrollView
        // Remounted per filter, so the system's search bar comes and goes with it.
        key={`${screen}-${filter}`}
        className="flex-1 bg-ground"
        contentInsetAdjustmentBehavior={pinned ? 'never' : 'automatic'}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-grid-2 px-page pb-16 pt-grid-2"
      >
        <View className="gap-1 rounded-2xl border border-line bg-surface p-2">
          <BarChips
            chips={[
              { value: 'log', label: 'Log' },
              { value: 'foods', label: 'Foods rows' },
            ]}
            chosen={screen}
            onChoose={setScreen}
          />
          {screen === 'log' ? (
            <>
              <BarChips
                chips={[
                  { value: 'grid', label: 'Grid' },
                  { value: 'rows', label: 'Rows' },
                  { value: 'sideways', label: 'Sideways' },
                ]}
                chosen={frequent}
                onChoose={setFrequent}
              />
              <BarChips
                chips={[
                  { value: 'wrap', label: 'Chips wrap' },
                  { value: 'sideways', label: 'Chips scroll' },
                ]}
                chosen={flow}
                onChoose={setFlow}
              />
              <BarChips
                chips={[
                  { value: 'field', label: 'Field' },
                  { value: 'pinned', label: 'Field pinned' },
                  { value: 'bar', label: 'Search bar' },
                ]}
                chosen={filter}
                onChoose={setFilter}
              />
            </>
          ) : null}
        </View>
        {screen === 'log' ? (
          <LogSheet
            frequent={frequent}
            flow={flow}
            filter={filter}
            query={query}
            setQuery={setQuery}
          />
        ) : (
          <FoodsList />
        )}
      </ScrollView>
    </>
  );
}
