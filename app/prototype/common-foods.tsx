import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Button } from '@/components/Button';
import { HEADING_ICON, ListHeading } from '@/components/CardHeading';
import { CardSlice } from '@/components/CardSlice';
import { FilterField } from '@/components/FilterField';
import { FoodRow } from '@/components/FoodRow';
import { FrequentFoods } from '@/components/FrequentFoods';
import { Hairline } from '@/components/Hairline';
import { NothingFound } from '@/components/NothingFound';
import { Text } from '@/components/Text';
import { TextAction } from '@/components/TextAction';
import { useRipple } from '@/components/useRipple';
import { inNameOrder, type Food, type Macros } from '@/domain/food';
import { narrowFoods } from '@/domain/foodFilter';

// PROTOTYPE (throwaway): Common foods in Log. Fake data; nothing is stored, no clock is read. The
// figures are plausible per 100 g, not the AFCD's own.

type Common = { id: number; afcd: string; short: string; macros: Macros };

const m = (protein: number, carbohydrate: number, fat: number, fibre?: number): Macros => ({
  protein,
  carbohydrate,
  fat,
  fibre,
});

export const CATALOG: Common[] = [
  { id: 1001, afcd: 'Broccoli, fresh, raw', short: 'Broccoli', macros: m(4.4, 2, 0.4, 4.1) },
  {
    id: 1002,
    afcd: 'Broccoli, fresh, boiled, drained',
    short: 'Broccoli, boiled',
    macros: m(4.1, 1.9, 0.4, 3.9),
  },
  { id: 1003, afcd: 'Broccolini, fresh, raw', short: 'Broccolini', macros: m(3.6, 2.2, 0.4, 3.4) },
  {
    id: 1004,
    afcd: 'Carrot, mature, fresh, peeled, raw',
    short: 'Carrot',
    macros: m(0.8, 6.1, 0.2, 3.3),
  },
  {
    id: 1005,
    afcd: 'Carrot, baby, fresh, raw',
    short: 'Carrot, baby',
    macros: m(0.9, 5.4, 0.2, 2.9),
  },
  { id: 1006, afcd: 'Tomato, common, fresh, raw', short: 'Tomato', macros: m(0.9, 2.4, 0.2, 1.6) },
  {
    id: 1007,
    afcd: 'Tomato, cherry, fresh, raw',
    short: 'Cherry tomatoes',
    macros: m(1, 3.1, 0.3, 1.8),
  },
  {
    id: 1008,
    afcd: 'Capsicum, red, fresh, raw',
    short: 'Capsicum, red',
    macros: m(1.3, 5.1, 0.3, 1.6),
  },
  {
    id: 1009,
    afcd: 'Banana, cavendish, peeled, raw',
    short: 'Banana',
    macros: m(1.4, 19.6, 0.3, 2.4),
  },
  {
    id: 1010,
    afcd: 'Apple, red skin, unpeeled, raw',
    short: 'Apple',
    macros: m(0.3, 12.4, 0.1, 2.4),
  },
  { id: 1011, afcd: 'Rockmelon, peeled, raw', short: 'Rockmelon', macros: m(0.6, 5.5, 0.1, 1) },
  {
    id: 1012,
    afcd: 'Chicken, breast, lean flesh, raw',
    short: 'Chicken breast',
    macros: m(23.3, 0, 1.6),
  },
  {
    id: 1013,
    afcd: 'Chicken, breast, lean flesh, baked, no added fat',
    short: 'Chicken breast, baked',
    macros: m(31.4, 0, 2.6),
  },
  {
    id: 1014,
    afcd: 'Chicken, thigh, lean flesh, raw',
    short: 'Chicken thigh',
    macros: m(19.6, 0, 5.4),
  },
  {
    id: 1015,
    afcd: 'Beef, mince, regular fat, raw',
    short: 'Beef mince',
    macros: m(18.6, 0, 15.3),
  },
  {
    id: 1016,
    afcd: 'Salmon, Atlantic, fillet, raw',
    short: 'Salmon fillet',
    macros: m(20.2, 0, 12.4),
  },
  {
    id: 1017,
    afcd: 'Sweet potato, orange, peeled, raw',
    short: 'Sweet potato',
    macros: m(1.6, 15.9, 0.1, 3),
  },
  {
    id: 1018,
    afcd: 'Potato, white, peeled, boiled',
    short: 'Potato, boiled',
    macros: m(2.1, 12.7, 0.1, 1.7),
  },
  {
    id: 1019,
    afcd: 'Zucchini, green skin, fresh, raw',
    short: 'Zucchini',
    macros: m(1.6, 1.7, 0.3, 1.3),
  },
  { id: 1020, afcd: 'Silverbeet, fresh, raw', short: 'Silverbeet', macros: m(1.8, 0.9, 0.2, 2.2) },
];

/** The user's own Foods, as a few weeks of logging leaves them: some of them scanned products. */
const YOURS: Food[] = [
  { id: 1, name: 'Greek yoghurt, Chobani plain', macros: m(9.5, 4, 0.4) },
  { id: 2, name: 'Rolled oats, Uncle Tobys', macros: m(11.6, 56.4, 8.5, 10.2) },
  { id: 3, name: 'Chicken breast, Woolworths tray', macros: m(23, 0, 1.8) },
  { id: 4, name: 'Light milk, Pauls', macros: m(3.7, 5.2, 1.4) },
  { id: 5, name: 'Sourdough, Bakers Delight', macros: m(9.1, 46.3, 1.8, 3.5) },
  { id: 6, name: 'Peanut butter, Bega smooth', macros: m(25.5, 12.7, 50.6, 8) },
];

type Variant = 'A' | 'B' | 'C';
type Names = 'afcd' | 'short';

// ---------- The bar ----------

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const ripple = useRipple(on ? 'on-accent' : 'ink');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      onPress={onPress}
      android_ripple={ripple}
      className={`min-h-target min-w-target items-center justify-center overflow-hidden rounded-full px-3 ios:active:opacity-60 ${
        on ? 'bg-accent' : 'border border-edge'
      }`}
    >
      <Text className={`font-language text-label ${on ? 'text-on-accent' : 'text-ink'}`}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Choice<T extends string>({
  title,
  options,
  value,
  onChange,
}: {
  title: string;
  options: readonly [T, string][];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View className="flex-row flex-wrap items-center gap-grid-1">
      <Text className="font-language text-label text-ink-mid">{title}</Text>
      {options.map(([option, label]) => (
        <Chip key={option} label={label} on={value === option} onPress={() => onChange(option)} />
      ))}
    </View>
  );
}

// ---------- The lists ----------

export const COMMON_ICON = { ios: 'leaf.fill', android: 'eco' } as const;

export function Card({
  title,
  icon,
  foods,
  onPick,
}: {
  title: string;
  icon: typeof COMMON_ICON | typeof HEADING_ICON.foods;
  foods: Food[];
  onPick: (food: Food) => void;
}) {
  return (
    <View>
      <ListHeading title={title} icon={icon} />
      {foods.map((food, index) => (
        <View key={food.id}>
          {index > 0 ? <Hairline /> : null}
          <CardSlice first={false} last={index === foods.length - 1}>
            <FoodRow food={food} onLog={() => onPick(food)} />
          </CardSlice>
        </View>
      ))}
    </View>
  );
}

/** Variant B's mixed list: a Common food's row says so under its name. */
function MixedCard({
  title,
  foods,
  common,
  onPick,
}: {
  title: string;
  foods: Food[];
  common: ReadonlySet<number>;
  onPick: (food: Food) => void;
}) {
  return (
    <View>
      <ListHeading title={title} icon={HEADING_ICON.foods} />
      {foods.map((food, index) => (
        <View key={food.id}>
          {index > 0 ? <Hairline /> : null}
          <CardSlice first={false} last={index === foods.length - 1}>
            <FoodRow food={food} onLog={() => onPick(food)} />
            {common.has(food.id) ? (
              <Text className="-mt-grid-1 px-grid-2 pb-grid-1 font-language text-label text-ink-mid">
                Common food
              </Text>
            ) : null}
          </CardSlice>
        </View>
      ))}
    </View>
  );
}

// ---------- The grams form, as a stand-in ----------

function GramsStandIn({
  food,
  isCommon,
  onLog,
  onCancel,
}: {
  food: Food;
  isCommon: boolean;
  onLog: () => void;
  onCancel: () => void;
}) {
  return (
    <View className="gap-grid-2 rounded-card bg-surface p-grid-2">
      <Text className="font-language-bold text-title text-ink">{food.name}</Text>
      <Text className="font-language text-body text-ink-mid">
        Grams: 150 · the form as it is today
      </Text>
      {isCommon ? (
        <Text className="font-language text-label text-ink-mid">
          Logging it adds it to your Foods.
        </Text>
      ) : null}
      <Button label="Log" onPress={onLog} />
      <TextAction label="Cancel" onPress={onCancel} />
    </View>
  );
}

// ---------- The page ----------

export default function CommonFoodsPrototype() {
  const { variant: asked } = useLocalSearchParams<{ variant?: string }>();
  const [variant, setVariant] = useState<Variant>(asked === 'B' || asked === 'C' ? asked : 'A');
  const [names, setNames] = useState<Names>('short');
  const [start, setStart] = useState<'some' | 'none'>('some');
  const [query, setQuery] = useState('');
  const [made, setMade] = useState<Food[]>([]);
  const [madeFrom, setMadeFrom] = useState<ReadonlySet<number>>(new Set());
  const [picked, setPicked] = useState<Food>();
  const [logged, setLogged] = useState<string>();
  const [browsing, setBrowsing] = useState(false);

  const yours = inNameOrder([...(start === 'some' ? YOURS : []), ...made]);
  const catalog: Food[] = inNameOrder(
    CATALOG.filter(({ id }) => !madeFrom.has(id)).map(({ id, afcd, short, macros }) => ({
      id,
      name: names === 'afcd' ? afcd : short,
      macros,
    })),
  );
  const commonIds = new Set(catalog.map(({ id }) => id));
  const trimmed = query.trim();
  const matching = narrowFoods(yours, trimmed);
  const commonMatching = trimmed ? narrowFoods(catalog, trimmed) : [];

  const reset = (next: () => void) => {
    next();
    setQuery('');
    setPicked(undefined);
    setLogged(undefined);
    setBrowsing(false);
  };

  const log = (food: Food) => {
    if (commonIds.has(food.id)) {
      // The Food is made as the Entry is saved: a new id, and the catalog leaves it out from now on.
      setMade([...made, { ...food, id: food.id + 5000 }]);
      setMadeFrom(new Set([...madeFrom, food.id]));
    }
    setLogged(food.name);
    setPicked(undefined);
    setQuery('');
    setBrowsing(false);
  };

  const bar = (
    <View className="gap-grid-1 rounded-card border border-edge p-grid-1">
      <Choice
        title="Variant"
        options={[
          ['A', 'A: below yours'],
          ['B', 'B: one list'],
          ['C', 'C: own page'],
        ]}
        value={variant}
        onChange={(v) => reset(() => setVariant(v))}
      />
      <Choice
        title="Names"
        options={[
          ['short', 'Short'],
          ['afcd', 'As the AFCD has them'],
        ]}
        value={names}
        onChange={setNames}
      />
      <Choice
        title="Your Foods"
        options={[
          ['some', 'Six'],
          ['none', 'None yet'],
        ]}
        value={start}
        onChange={(v) =>
          reset(() => {
            setStart(v);
            setMade([]);
            setMadeFrom(new Set());
          })
        }
      />
      <Choice
        title="Type"
        options={[
          ['', 'Nothing'],
          ['broc', '“broc”'],
          ['chicken', '“chicken”'],
          ['quinoa', '“quinoa”'],
        ]}
        value={(['', 'broc', 'chicken', 'quinoa'] as const).find((q) => q === query) ?? ''}
        onChange={(q) => {
          setQuery(q);
          setPicked(undefined);
        }}
      />
    </View>
  );

  const loggedLine = logged ? (
    <View className="rounded-card bg-surface p-grid-2">
      <Text className="font-language-bold text-body text-ink">{`Logged: ${logged}`}</Text>
      <Text className="font-language text-label text-ink-mid">150 g</Text>
    </View>
  ) : null;

  const frequent = trimmed ? null : (
    <FrequentFoods
      frequent={yours.slice(0, 4)}
      unreadable={false}
      nothingLogged={false}
      onLog={(id) => {
        const food = yours.find((f) => f.id === id);
        if (food) setPicked(food);
      }}
      onRetry={() => {}}
    />
  );

  const nothing =
    trimmed && matching.length === 0 && commonMatching.length === 0 ? (
      <NothingFound words={`No foods match “${trimmed}”.`} />
    ) : null;

  let body;
  if (picked) {
    body = (
      <GramsStandIn
        food={picked}
        isCommon={commonIds.has(picked.id)}
        onLog={() => log(picked)}
        onCancel={() => setPicked(undefined)}
      />
    );
  } else if (variant === 'C' && browsing) {
    const listed = trimmed ? commonMatching : catalog;
    body = (
      <>
        <TextAction label="‹ Log" onPress={() => reset(() => {})} />
        <Text accessibilityRole="header" className="font-language-bold text-title text-ink">
          Common foods
        </Text>
        <FilterField label="Filter common foods" query={query} onChange={setQuery} />
        {listed.length > 0 ? (
          <Card
            title={trimmed ? 'Matching common foods' : 'All common foods'}
            icon={COMMON_ICON}
            foods={listed}
            onPick={setPicked}
          />
        ) : (
          <NothingFound words={`No common foods match “${trimmed}”.`} />
        )}
      </>
    );
  } else {
    body = (
      <>
        {loggedLine}
        <FilterField label="Filter foods" query={query} onChange={setQuery} />
        <Button label="Log an estimate instead" onPress={() => {}} secondary />
        {variant === 'C' ? (
          <Button
            label="Browse common foods"
            onPress={() => {
              setQuery('');
              setBrowsing(true);
            }}
            secondary
          />
        ) : null}
        {frequent}
        {variant === 'B' ? (
          trimmed ? (
            matching.length + commonMatching.length > 0 ? (
              <MixedCard
                title="Matching foods"
                foods={inNameOrder([...matching, ...commonMatching])}
                common={commonIds}
                onPick={setPicked}
              />
            ) : null
          ) : yours.length > 0 ? (
            <MixedCard title="All foods" foods={yours} common={commonIds} onPick={setPicked} />
          ) : null
        ) : (
          <>
            {matching.length > 0 ? (
              <Card
                title={trimmed ? 'Matching foods' : 'All foods'}
                icon={HEADING_ICON.foods}
                foods={matching}
                onPick={setPicked}
              />
            ) : null}
            {variant === 'A' && commonMatching.length > 0 ? (
              <Card
                title="Common foods"
                icon={COMMON_ICON}
                foods={commonMatching}
                onPick={setPicked}
              />
            ) : null}
          </>
        )}
        {variant === 'C' && trimmed && matching.length === 0 ? (
          <NothingFound words={`No foods match “${trimmed}”. Try Browse common foods.`} />
        ) : (
          nothing
        )}
        {!trimmed && yours.length === 0 ? (
          <Text className="font-language text-body text-ink-mid">
            {variant === 'C'
              ? 'No foods yet. Browse common foods, or add one from Foods.'
              : 'No foods yet. Type a food’s name to find a common food, or add one from Foods.'}
          </Text>
        ) : null}
      </>
    );
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      className="flex-1 bg-ground"
      contentContainerClassName="gap-grid-2 px-page py-grid-2"
    >
      {bar}
      <Text accessibilityRole="header" className="font-language-bold text-title text-ink">
        Log
      </Text>
      {body}
    </ScrollView>
  );
}
