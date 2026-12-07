import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { CardSlice } from '@/components/CardSlice';
import { FieldFrame } from '@/components/FieldFrame';
import { FoodRow } from '@/components/FoodRow';
import { FormHeader, useFormPresentation } from '@/components/FormHeader';
import { FormPage } from '@/components/FormPage';
import { Hairline } from '@/components/Hairline';
import { Input } from '@/components/Input';
import { Row } from '@/components/Row';
import { ShowAll } from '@/components/ShowAll';
import { TagsField } from '@/components/TagsField';
import { Text } from '@/components/Text';
import { grams, kcal, whole } from '@/components/figures';
import { toggled } from '@/components/toggled';
import { useRipple } from '@/components/useRipple';
import { caloriesPer100g, type Food, type Macros } from '@/domain/food';

// PROTOTYPE (throwaway): how a Food is edited. Fake data; nothing is stored.

const BEANS: Food = {
  id: 1,
  name: 'Kidney beans, drained',
  macros: { protein: 7.6, carbohydrate: 12.7, fat: 0.6, fibre: 6.4 },
  barcode: '9300601123456',
};
/** Its fat mistyped as 51 when it was added; the label says 81. */
const BUTTER: Food = {
  id: 2,
  name: 'Salted butter',
  macros: { protein: 0.9, carbohydrate: 0.6, fat: 51 },
  barcode: '9310036001234',
};
const NUTELLA: Food = {
  id: 3,
  name: 'Nutella',
  macros: { protein: 6.3, carbohydrate: 57.5, fat: 30 },
};

/** A Recipe that holds the Food: the calories of its other Ingredients, the Food's grams, and its Cooked weight. */
type Using = { name: string; restKcal: number; grams: number; cooked: number };

const USING: Record<number, readonly Using[]> = {
  1: [{ name: 'Chilli con carne', restKcal: 1025, grams: 400, cooked: 1520 }],
  2: [
    { name: 'Shortbread', restKcal: 1650, grams: 250, cooked: 820 },
    { name: 'Banana bread', restKcal: 1900, grams: 115, cooked: 950 },
    { name: 'Mashed potato', restKcal: 640, grams: 60, cooked: 1100 },
    { name: 'Cheese sauce', restKcal: 980, grams: 50, cooked: 900 },
    { name: 'Scrambled eggs', restKcal: 560, grams: 20, cooked: 380 },
    { name: 'Garlic bread', restKcal: 1150, grams: 80, cooked: 520 },
    { name: 'Pancakes', restKcal: 1250, grams: 30, cooked: 900 },
    { name: 'Risotto', restKcal: 1700, grams: 40, cooked: 1600 },
    { name: 'Chicken korma', restKcal: 2100, grams: 25, cooked: 1900 },
    { name: 'Porridge', restKcal: 900, grams: 10, cooked: 1200 },
    { name: 'Roast vegetables', restKcal: 600, grams: 15, cooked: 1300 },
    { name: 'Mushroom soup', restKcal: 400, grams: 5, cooked: 1500 },
  ],
};

const per100g = ({ restKcal, grams: weight, cooked }: Using, macros: Macros) =>
  ((restKcal + (caloriesPer100g(macros) * weight) / 100) * 100) / cooked;

const FIELDS = [
  ['protein', `Protein per ${grams(100)}`],
  ['carbohydrate', `Carbohydrate per ${grams(100)}`],
  ['fat', `Fat per ${grams(100)}`],
  ['fibre', `Fibre per ${grams(100)}, optional`],
] as const;

type Field = (typeof FIELDS)[number][0];
type State = 'foods' | 'edit';

const typedOf = (food: Food): Record<Field, string> => ({
  protein: String(food.macros.protein),
  carbohydrate: String(food.macros.carbohydrate),
  fat: String(food.macros.fat),
  fibre: food.macros.fibre === undefined ? '' : String(food.macros.fibre),
});

const said = (typed: string) => (typed.trim() === '' ? undefined : Number.parseFloat(typed));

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

/** The Recipes a correction works out again: the count, the three that move most, the rest on Show all. */
function Updates({ food, macros }: { food: Food; macros: Macros }) {
  const [all, setAll] = useState(false);
  const moves = (USING[food.id] ?? [])
    .map((recipe) => ({
      name: recipe.name,
      before: per100g(recipe, food.macros),
      after: per100g(recipe, macros),
    }))
    .sort(
      (a, b) =>
        Math.abs(whole(b.after) - whole(b.before)) - Math.abs(whole(a.after) - whole(a.before)),
    );
  if (moves.length === 0) return null;
  const shown = all ? moves : moves.slice(0, 3);
  return (
    <View className="overflow-hidden rounded-card bg-surface-lift">
      <Text className="px-grid-2 pt-grid-2 font-language-bold text-body text-ink">
        {`Also updates ${moves.length} ${moves.length === 1 ? 'recipe' : 'recipes'}`}
      </Text>
      {shown.map((move, i) => (
        <View key={move.name}>
          {i > 0 ? <Hairline /> : null}
          <Row
            name={move.name}
            detail={`was ${kcal(move.before)} per ${grams(100)}`}
            figure={kcal(move.after)}
            spoken={`${move.name}, from ${kcal(move.before)} to ${kcal(move.after)} per 100 grams`}
          />
        </View>
      ))}
      {moves.length > 3 ? (
        <>
          <Hairline />
          <ShowAll
            label={all ? 'Show less' : `Show all ${moves.length}`}
            opens={all ? 'up' : 'down'}
            onPress={() => setAll(!all)}
          />
        </>
      ) : null}
    </View>
  );
}

export default function EditFoodPrototype() {
  const router = useRouter();
  const presentation = useFormPresentation();
  const [state, setState] = useState<State>('foods');
  const [food, setFood] = useState<Food>(BEANS);
  const [name, setName] = useState(BEANS.name);
  const [typed, setTyped] = useState(typedOf(BEANS));
  const [chosen, setChosen] = useState<string[]>(['Dinner']);
  const [newTag, setNewTag] = useState('');
  const leave = () => router.back();
  const open = (opened: Food, changes: Partial<Record<Field, string>> = {}) => {
    setFood(opened);
    setName(opened.name);
    setTyped({ ...typedOf(opened), ...changes });
    setState('edit');
  };
  const macros: Macros = {
    protein: said(typed.protein) ?? 0,
    carbohydrate: said(typed.carbohydrate) ?? 0,
    fat: said(typed.fat) ?? 0,
    fibre: said(typed.fibre),
  };
  const moved = FIELDS.some(([field]) => said(typed[field]) !== food.macros[field]);
  const bar = (
    <View className="flex-row flex-wrap gap-grid-1 rounded-card border border-edge p-grid-1">
      <Chip label="Foods" on={state === 'foods'} onPress={() => setState('foods')} />
      <Chip
        label="Beans, as it opens"
        on={state === 'edit' && food === BEANS && !moved}
        onPress={() => open(BEANS)}
      />
      <Chip
        label="Beans, carbohydrate 22"
        on={state === 'edit' && food === BEANS && moved}
        onPress={() => open(BEANS, { carbohydrate: '22' })}
      />
      <Chip
        label="Butter, fat 81"
        on={state === 'edit' && food === BUTTER}
        onPress={() => open(BUTTER, { fat: '81' })}
      />
    </View>
  );

  if (state === 'foods') {
    return (
      <>
        {/* One presentation in every state: changing it remounts the page and loses the state. */}
        <Stack.Screen options={presentation} />
        <FormHeader title="Foods" onCancel={leave} />
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          className="flex-1 bg-ground"
          contentContainerClassName="gap-grid-2 px-page py-grid-2"
        >
          {bar}
          <Text className="font-language text-label text-ink-mid">
            Press a food to edit it; swipe it left to delete it.
          </Text>
          <View>
            <CardSlice first last={false}>
              <FoodRow food={BEANS} onLog={() => open(BEANS)} />
            </CardSlice>
            <Hairline />
            <CardSlice first={false} last={false}>
              <FoodRow food={BUTTER} onLog={() => open(BUTTER)} />
            </CardSlice>
            <Hairline />
            <CardSlice first={false} last>
              <FoodRow food={NUTELLA} onLog={() => undefined} />
            </CardSlice>
          </View>
        </ScrollView>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={presentation} />
      <FormPage
        title="Edit food"
        onCancel={() => setState('foods')}
        line={
          moved ? (
            <Text className="text-center font-language text-label text-ink-mid">
              Food you’ve already logged keeps the figures it was logged with.
            </Text>
          ) : undefined
        }
        action="Save changes"
        onAction={() => setState('foods')}
      >
        {bar}
        {food.barcode ? (
          <Text className="font-language text-label text-ink-mid">{`Barcode ${food.barcode}`}</Text>
        ) : null}
        <FieldFrame label="Name">
          <Input
            accessibilityLabel="Name"
            value={name}
            onChangeText={setName}
            className="border border-edge bg-surface-lift font-language text-body"
          />
        </FieldFrame>
        {FIELDS.map(([field, label]) => (
          <FieldFrame key={field} label={label}>
            <Input
              accessibilityLabel={label}
              value={typed[field]}
              onChangeText={(text) => setTyped({ ...typed, [field]: text })}
              keyboardType="decimal-pad"
              className="border border-edge bg-surface-lift font-language text-body"
            />
          </FieldFrame>
        ))}
        {moved ? <Updates key={food.id} food={food} macros={macros} /> : null}
        <TagsField
          offered={['Breakfast', 'Dinner', 'Baking']}
          chosen={chosen}
          typed={newTag}
          onType={setNewTag}
          onToggle={(tag) => setChosen([...toggled(chosen, tag)])}
          onAdd={() => setNewTag('')}
        />
      </FormPage>
    </>
  );
}
