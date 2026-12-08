import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Button } from '@/components/Button';
import { CardSlice } from '@/components/CardSlice';
import { DeletableRow } from '@/components/DeletableRow';
import { FieldFrame } from '@/components/FieldFrame';
import { FoodRow } from '@/components/FoodRow';
import { FormHeader, useFormPresentation } from '@/components/FormHeader';
import { FormPage } from '@/components/FormPage';
import { Hairline } from '@/components/Hairline';
import { Input } from '@/components/Input';
import { QuietNote } from '@/components/QuietNote';
import { Row } from '@/components/Row';
import { TagsField } from '@/components/TagsField';
import { Text } from '@/components/Text';
import { grams, kcal, spokenGrams, spokenKcal } from '@/components/figures';
import { per100gWords } from '@/components/per100gWords';
import { toggled } from '@/components/toggled';
import { useRipple } from '@/components/useRipple';
import { caloriesPer100g, type Food, type Macros } from '@/domain/food';

// PROTOTYPE (throwaway): how a Recipe is built, weighed and filed. Fake data; nothing is stored.

const FOODS: Record<string, Macros> = {
  'Beef mince 5%': { protein: 21.4, carbohydrate: 0, fat: 5 },
  'Kidney beans, drained': { protein: 7.6, carbohydrate: 12.7, fat: 0.6, fibre: 6.4 },
  'Chopped tomatoes': { protein: 1.1, carbohydrate: 3.5, fat: 0.2, fibre: 1 },
  'Brown onion': { protein: 1.1, carbohydrate: 7.6, fat: 0.1, fibre: 1.7 },
  'Olive oil': { protein: 0, carbohydrate: 0, fat: 100 },
};

const CHILLI = [
  { name: 'Beef mince 5%', grams: 500 },
  { name: 'Kidney beans, drained', grams: 400 },
  { name: 'Chopped tomatoes', grams: 800 },
  { name: 'Brown onion', grams: 150 },
  { name: 'Olive oil', grams: 15 },
];

const COOKED = 1520;

type Line = { name: string; grams: number };

const NONE: Macros = { protein: 0, carbohydrate: 0, fat: 0 };
const macrosOf = (name: string) => FOODS[name] ?? NONE;

const kcalOf = ({ name, grams: weight }: Line) => (caloriesPer100g(macrosOf(name)) * weight) / 100;
const rawTotal = (lines: readonly Line[]) => lines.reduce((sum, line) => sum + line.grams, 0);

/** The Ingredients' macros summed, over the Cooked weight; fibre and alcohol where any states them. */
function recipeMacros(lines: readonly Line[], cooked: number): Macros {
  const sum = (pick: (m: Macros) => number | undefined) =>
    lines.reduce((total, line) => total + ((pick(macrosOf(line.name)) ?? 0) * line.grams) / 100, 0);
  const anyStates = (pick: (m: Macros) => number | undefined) =>
    lines.some((line) => pick(macrosOf(line.name)) !== undefined);
  const per = 100 / cooked;
  return {
    protein: sum((m) => m.protein) * per,
    carbohydrate: sum((m) => m.carbohydrate) * per,
    fat: sum((m) => m.fat) * per,
    fibre: anyStates((m) => m.fibre) ? sum((m) => m.fibre) * per : undefined,
  };
}

const NUTELLA: Food = {
  id: 1,
  name: 'Nutella',
  macros: { protein: 6.3, carbohydrate: 57.5, fat: 30 },
};
const OATS: Food = {
  id: 2,
  name: 'Overnight oats',
  macros: { protein: 9.8, carbohydrate: 18.2, fat: 4.1, fibre: 2.6 },
};

type Variant = 'A' | 'B';
type State = 'foods' | 'page' | 'ingredients' | 'grams' | 'weigh' | 'finish' | 'one';
/** Why the steps are open: a new Recipe, or one already weighed, edited. */
type Mode = 'new' | 'edit';

const STATES: Record<Variant, readonly [State, string][]> = {
  A: [
    ['foods', 'Foods'],
    ['page', 'Recipe page'],
    ['ingredients', '1 Ingredients'],
    ['grams', 'Grams'],
    ['weigh', '2 Weigh'],
    ['finish', '3 Finish'],
  ],
  B: [
    ['foods', 'Foods'],
    ['one', 'One screen'],
  ],
};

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

/** The floating bar: the variant, the state, and whether the recipe has anything in it yet. */
function Bar(props: {
  variant: Variant;
  state: State;
  empty: boolean;
  onVariant: (v: Variant) => void;
  onState: (s: State) => void;
  onEmpty: (e: boolean) => void;
}) {
  return (
    <View className="gap-grid-1 rounded-card border border-edge p-grid-1">
      <View className="flex-row flex-wrap gap-grid-1">
        {(['A', 'B'] as const).map((v) => (
          <Chip
            key={v}
            label={v === 'A' ? 'A · steps' : 'B · one screen'}
            on={props.variant === v}
            onPress={() => props.onVariant(v)}
          />
        ))}
        <Chip
          label={props.empty ? 'Empty' : 'Filled'}
          on={false}
          onPress={() => props.onEmpty(!props.empty)}
        />
      </View>
      <View className="flex-row flex-wrap gap-grid-1">
        {STATES[props.variant].map(([s, label]) => (
          <Chip key={s} label={label} on={props.state === s} onPress={() => props.onState(s)} />
        ))}
      </View>
    </View>
  );
}

/** The Ingredients: a press edits one's grams, a swipe to the left deletes it. */
function IngredientRows({
  lines,
  onEdit,
  onDelete,
}: {
  lines: readonly Line[];
  onEdit: (line: Line) => void;
  onDelete: (line: Line) => void;
}) {
  return (
    <View className="overflow-hidden rounded-card bg-surface-lift">
      {lines.map((line, i) => (
        <View key={line.name}>
          {i > 0 ? <Hairline /> : null}
          <DeletableRow onDelete={() => onDelete(line)}>
            <Row
              name={line.name}
              detail={grams(line.grams)}
              figure={kcal(kcalOf(line))}
              spoken={`${line.name}, ${spokenGrams(line.grams)}, ${spokenKcal(kcalOf(line))}`}
              onPress={() => onEdit(line)}
              onDelete={() => onDelete(line)}
            />
          </DeletableRow>
        </View>
      ))}
    </View>
  );
}

function RawTotal({ lines }: { lines: readonly Line[] }) {
  const calories = lines.reduce((sum, line) => sum + kcalOf(line), 0);
  return (
    <Text className="font-language text-label text-ink-mid">
      {`Raw total ${grams(rawTotal(lines))} · ${kcal(calories)}`}
    </Text>
  );
}

function NameField({ name, onName }: { name: string; onName: (n: string) => void }) {
  return (
    <FieldFrame label="Recipe name">
      <Input
        accessibilityLabel="Recipe name"
        value={name}
        onChangeText={onName}
        className="font-language text-body border border-edge bg-surface-lift"
      />
    </FieldFrame>
  );
}

function CookedField({
  cooked,
  onCooked,
  lines,
}: {
  cooked: string;
  onCooked: (c: string) => void;
  lines: readonly Line[];
}) {
  return (
    <View className="gap-grid-1">
      <FieldFrame label="Cooked weight (g)">
        <Input
          accessibilityLabel="Cooked weight in grams"
          value={cooked}
          onChangeText={onCooked}
          keyboardType="decimal-pad"
          className="font-language text-body border border-edge bg-surface-lift"
        />
      </FieldFrame>
      <Text className="font-language text-label text-ink-mid">
        Weigh the finished dish without its pot.
      </Text>
      {lines.length > 0 ? (
        <Button
          label={`Nothing cooked off: ${grams(rawTotal(lines))}`}
          secondary
          onPress={() => onCooked(String(rawTotal(lines)))}
        />
      ) : null}
    </View>
  );
}

/** What 100 g of the dish holds, or nothing at all until there is a weight to share it over. */
function Preview({ lines, cooked }: { lines: readonly Line[]; cooked: string }) {
  const weight = Number.parseFloat(cooked);
  if (lines.length === 0 || !(weight > 0)) return null;
  const macros = recipeMacros(lines, weight);
  const words = per100gWords(macros);
  // jscpd:ignore-start: the throwaway prototype's preview, which RecipePreview builds for real; it goes
  // with the prototype at the epic's teardown (NOTES.md).
  return (
    <QuietNote
      sign={{ ios: 'fork.knife', android: 'restaurant' }}
      title={<Text className="font-language-bold text-body text-ink">{`Per ${grams(100)}`}</Text>}
    >
      <Text className="font-language text-body text-ink">
        {`${words.figure} · ${grams(macros.protein)} protein`}
      </Text>
      <Text className="font-language text-label text-ink-mid">
        {`${grams(macros.carbohydrate)} carbohydrate · ${grams(macros.fat)} fat · ${
          macros.fibre === undefined ? 'fibre not stated' : `${grams(macros.fibre)} fibre`
        }`}
      </Text>
    </QuietNote>
  );
  // jscpd:ignore-end
}

function Tags() {
  const [chosen, setChosen] = useState<string[]>(['Dinner']);
  const [typed, setTyped] = useState('');
  return (
    <TagsField
      offered={['Breakfast', 'Dinner', 'Batch cook']}
      chosen={chosen}
      typed={typed}
      onType={setTyped}
      onToggle={(name) => setChosen([...toggled(chosen, name)])}
      onAdd={() => setTyped('')}
    />
  );
}

export default function RecipePrototype() {
  const router = useRouter();
  const params = useLocalSearchParams<{ variant?: string }>();
  const [variant, setVariant] = useState<Variant>(params.variant === 'B' ? 'B' : 'A');
  const [state, setState] = useState<State>('foods');
  const [empty, setEmpty] = useState(false);
  const [name, setName] = useState('Chilli con carne');
  const [cooked, setCooked] = useState(String(COOKED));
  const [weighed, setWeighed] = useState(false);
  const [mode, setMode] = useState<Mode>('new');
  /** An Ingredient's grams changed in this edit, so the dish is weighed again. */
  const [changed, setChanged] = useState(false);
  const [gramsTyped, setGramsTyped] = useState('400');
  const [lines, setLines] = useState<readonly Line[]>(CHILLI);
  /** The Ingredient whose grams are being changed; none while one is being added. */
  const [editing, setEditing] = useState<Line>();
  const presentation = useFormPresentation();
  const edit = (line: Line) => {
    setEditing(line);
    setGramsTyped(String(line.grams));
    setState('grams');
  };
  const add = () => {
    setEditing(undefined);
    setGramsTyped('400');
    setState('grams');
  };
  const remove = (line: Line) => {
    setLines(lines.filter((l) => l.name !== line.name));
    setChanged(true);
  };
  const leave = () => router.back();
  const bar = (
    <Bar
      variant={variant}
      state={state}
      empty={empty}
      onVariant={(v) => {
        setVariant(v);
        setState('foods');
      }}
      onState={(s) => {
        if (s === 'page') setWeighed(true);
        setState(s);
      }}
      onEmpty={(e) => {
        setEmpty(e);
        setLines(e ? [] : CHILLI);
        setName(e ? '' : 'Chilli con carne');
        setCooked(e ? '' : String(COOKED));
      }}
    />
  );
  const start = () => {
    setMode('new');
    setState(variant === 'A' ? 'ingredients' : 'one');
  };
  const saved = () => {
    setWeighed(true);
    setState('foods');
  };
  const chilliPer100g = per100gWords(recipeMacros(lines, Number.parseFloat(cooked) || COOKED));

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
          <View className="flex-row gap-grid-1">
            <View className="flex-1">
              <Button label="Add food" onPress={() => undefined} />
            </View>
            <View className="flex-1">
              <Button label="Add recipe" secondary onPress={start} />
            </View>
          </View>
          <View>
            <CardSlice first last={false}>
              {weighed ? (
                <Row
                  name="Chilli con carne"
                  detail={`Recipe · ${lines.length} ingredients · makes ${grams(Number.parseFloat(cooked) || COOKED)}`}
                  figure={chilliPer100g.figure}
                  spoken={`Chilli con carne, a recipe, ${chilliPer100g.spoken}`}
                  onPress={() => setState('page')}
                />
              ) : (
                <View className="gap-grid-1 px-grid-2 py-3">
                  <Text className="font-language text-body text-ink">Chilli con carne</Text>
                  <Text className="font-language text-label text-ink-mid">
                    {`Recipe · ${lines.length} ingredients · Not weighed yet`}
                  </Text>
                  <Button
                    label="Weigh it"
                    secondary
                    onPress={() => setState(variant === 'A' ? 'weigh' : 'one')}
                  />
                </View>
              )}
            </CardSlice>
            <Hairline />
            <CardSlice first={false} last={false}>
              <FoodRow food={OATS} />
              <Text className="px-grid-2 pb-3 font-language text-label text-ink-mid">
                {`Recipe · 4 ingredients · makes ${grams(1240)}`}
              </Text>
            </CardSlice>
            <Hairline />
            <CardSlice first={false} last>
              <FoodRow food={NUTELLA} />
            </CardSlice>
          </View>
        </ScrollView>
      </>
    );
  }

  if (state === 'page') {
    return (
      <>
        <Stack.Screen options={presentation} />
        <FormPage
          title="Chilli con carne"
          onCancel={() => setState('foods')}
          action="Edit"
          onAction={() => {
            setMode('edit');
            setChanged(false);
            setState('ingredients');
          }}
        >
          {bar}
          <Preview lines={lines} cooked={cooked || String(COOKED)} />
          <Text className="font-language-bold text-body text-ink">Ingredients</Text>
          <View className="overflow-hidden rounded-card bg-surface-lift">
            {lines.map((line, i) => (
              <View key={line.name}>
                {i > 0 ? <Hairline /> : null}
                <Row
                  name={line.name}
                  detail={grams(line.grams)}
                  figure={kcal(kcalOf(line))}
                  spoken={`${line.name}, ${spokenGrams(line.grams)}`}
                />
              </View>
            ))}
          </View>
          <Text className="font-language text-label text-ink-mid">
            {`${grams(rawTotal(lines))} raw · makes ${grams(Number.parseFloat(cooked) || COOKED)}`}
          </Text>
        </FormPage>
      </>
    );
  }

  if (state === 'grams') {
    const typed = Number.parseFloat(gramsTyped);
    const food = editing?.name ?? 'Kidney beans, drained';
    return (
      <>
        <Stack.Screen options={presentation} />
        <FormPage
          title={food}
          onCancel={() => setState('ingredients')}
          line={
            editing ? (
              <Button
                label="Remove from recipe"
                secondary
                onPress={() => {
                  remove(editing);
                  setState('ingredients');
                }}
              />
            ) : undefined
          }
          action={editing ? 'Save' : 'Add to recipe'}
          onAction={() => {
            if (typed > 0) {
              setChanged(true);
              setLines(
                editing
                  ? lines.map((l) => (l.name === editing.name ? { ...l, grams: typed } : l))
                  : [...lines.filter((l) => l.name !== food), { name: food, grams: typed }],
              );
            }
            setState('ingredients');
          }}
        >
          {bar}
          {editing ? null : (
            <Text className="font-language text-label text-ink-mid">
              Picked from Log’s own list: Frequent foods, the filter, the tags, Scan barcode and Add
              food.
            </Text>
          )}
          <FieldFrame label="Weight (g)">
            <Input
              accessibilityLabel="Weight in grams"
              value={gramsTyped}
              onChangeText={setGramsTyped}
              keyboardType="decimal-pad"
              autoFocus
              className="font-language text-body border border-edge bg-surface-lift"
            />
          </FieldFrame>
          {typed > 0 ? (
            <Text className="font-language text-label text-ink-mid">
              {`${editing ? 'Comes to' : 'Adds'} ${kcal(kcalOf({ name: food, grams: typed }))}`}
            </Text>
          ) : null}
        </FormPage>
      </>
    );
  }

  if (state === 'ingredients') {
    return (
      <>
        <Stack.Screen options={presentation} />
        <FormPage
          title={mode === 'new' ? 'New recipe' : 'Edit recipe'}
          onCancel={mode === 'new' ? leave : () => setState('foods')}
          line={
            mode === 'edit' && !changed ? (
              <Button
                label="Weigh it again"
                secondary
                onPress={() => {
                  setCooked('');
                  setState('weigh');
                }}
              />
            ) : (
              <>
                <Text className="text-center font-language text-label text-ink-mid">
                  {mode === 'edit'
                    ? 'Its grams changed, so weigh the dish again.'
                    : 'Kept as you go. Weigh it when it’s cooked.'}
                </Text>
                <Button
                  label="Weigh it later"
                  secondary
                  onPress={() => {
                    setWeighed(false);
                    setState('foods');
                  }}
                />
              </>
            )
          }
          action={mode === 'edit' && !changed ? 'Save changes' : 'Weigh it now'}
          onAction={
            mode === 'edit' && !changed
              ? saved
              : () => {
                  if (mode === 'edit') setCooked('');
                  setState('weigh');
                }
          }
        >
          {bar}
          <NameField name={name} onName={setName} />
          <Text className="font-language-bold text-body text-ink">Ingredients</Text>
          {lines.length === 0 ? (
            <Text className="font-language text-label text-ink-mid">
              Add each food as it goes in, weighed raw.
            </Text>
          ) : (
            <IngredientRows lines={lines} onEdit={edit} onDelete={remove} />
          )}
          <Button
            label="Add ingredient"
            sign={{ ios: 'plus', android: 'add' }}
            secondary
            onPress={add}
          />
          {lines.length > 0 ? <RawTotal lines={lines} /> : null}
        </FormPage>
      </>
    );
  }

  if (state === 'weigh') {
    return (
      <>
        <Stack.Screen options={presentation} />
        <FormPage
          title={name || 'New recipe'}
          onCancel={leave}
          action="Next"
          onAction={() => setState('finish')}
        >
          {bar}
          <RawTotal lines={lines} />
          <CookedField cooked={cooked} onCooked={setCooked} lines={lines} />
          {mode === 'edit' ? (
            <Button
              label={`Same as last time: ${grams(COOKED)}`}
              secondary
              onPress={() => setCooked(String(COOKED))}
            />
          ) : null}
        </FormPage>
      </>
    );
  }

  if (state === 'finish') {
    return (
      <>
        <Stack.Screen options={presentation} />
        <FormPage
          title={name || 'New recipe'}
          onCancel={leave}
          action="Save recipe"
          onAction={saved}
        >
          {bar}
          <Preview lines={lines} cooked={cooked} />
          <Text className="font-language text-label text-ink-mid">
            {`${lines.length} ingredients · ${grams(rawTotal(lines))} raw · makes ${grams(Number.parseFloat(cooked) || 0)}`}
          </Text>
          <Tags />
        </FormPage>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={presentation} />
      <FormPage title="New recipe" onCancel={leave} action="Save recipe" onAction={leave}>
        {bar}
        <NameField name={name} onName={setName} />
        <Text className="font-language-bold text-body text-ink">Ingredients</Text>
        {lines.length === 0 ? (
          <Text className="font-language text-label text-ink-mid">
            Add each food as it goes in, weighed raw.
          </Text>
        ) : (
          <IngredientRows lines={lines} onEdit={() => undefined} onDelete={remove} />
        )}
        <Button
          label="Add ingredient"
          sign={{ ios: 'plus', android: 'add' }}
          secondary
          onPress={() => undefined}
        />
        {lines.length > 0 ? <RawTotal lines={lines} /> : null}
        <CookedField cooked={cooked} onCooked={setCooked} lines={lines} />
        <Preview lines={lines} cooked={cooked} />
        <Tags />
      </FormPage>
    </>
  );
}
