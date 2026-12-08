import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { View } from 'react-native';

import { foodAsEdited, FOOD_FIELDS, formOfFood, taggedFoodForm } from '@/components/foodForm';
import { grams, kcal } from '@/components/figures';
import { formFault } from '@/components/formFault';
import { FormField } from '@/components/FormField';
import { FormPage } from '@/components/FormPage';
import { FormTags } from '@/components/FormTags';
import { Row } from '@/components/Row';
import { ShowAll } from '@/components/ShowAll';
import { tagFieldsOf } from '@/components/tagFields';
import { UnreadablePage } from '@/components/UnreadablePage';
import { Text } from '@/components/Text';
import { useDiscard } from '@/components/useDiscard';
import { useFirstFault } from '@/components/useFirstFault';
import { useSave } from '@/components/useSave';
// jscpd:ignore-start: two pages of Foods import alike; nothing to share.
import type { Food } from '@/domain/food';
import { recipeMoves } from '@/domain/recipe';
import { shownName } from '@/domain/shownName';
import { useFoodStore } from '@/storage/FoodStoreContext';
import { useFoods } from '@/storage/useFoods';
import { useRecipes } from '@/storage/useRecipes';
// jscpd:ignore-end

/** The form, given the Food it edits. */
function EditForm({ food }: { food: Food }) {
  const router = useRouter();
  const store = useFoodStore();
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitted, isDirty, isSubmitting, dirtyFields },
  } = useForm({
    mode: 'onTouched',
    resolver: zodResolver(taggedFoodForm),
    defaultValues: {
      ...formOfFood(food),
      ...tagFieldsOf(food.tags),
    },
  });
  // The Recipes holding it that the Macros typed would move, once a Macro moves (#395).
  const typed = taggedFoodForm.safeParse(useWatch({ control }));
  const { recipes } = useRecipes();
  const macroMoved = FOOD_FIELDS.slice(1).some(([name]) => dirtyFields[name]);
  const moves =
    macroMoved && typed.success && Array.isArray(recipes)
      ? recipeMoves(recipes, food, foodAsEdited(typed.data, food).macros)
      : [];
  const [allMoves, setAllMoves] = useState(false);
  // What is being saved is not there to be discarded.
  const letGo = useDiscard(isDirty && !isSubmitting, 'Discard changes?');
  const { scroll, onLayoutOf, show } = useFirstFault(FOOD_FIELDS.map(([name]) => name));
  const save = useSave({
    form: { handleSubmit, setError },
    write: (said) => store.update(food.id, foodAsEdited(said, food), said.chosen),
    failed: 'Could not save food. What you typed is still here.',
    // Saved: what was typed is kept, so nothing asks.
    leave: () => {
      letGo();
      router.back();
    },
    onRefused: show,
  });
  return (
    <FormPage
      title="Edit food"
      onCancel={() => router.back()}
      fault={formFault({ errors, isSubmitted })}
      line={
        // Every field but the name is a Macro.
        FOOD_FIELDS.slice(1).some(([name]) => dirtyFields[name]) ? (
          <Text className="font-language text-label text-ink-mid">
            Food you’ve already logged keeps the figures it was logged with.
          </Text>
        ) : undefined
      }
      action="Save changes"
      onAction={save}
      scroll={scroll}
    >
      {food.barcode ? (
        <Text className="font-language text-label text-ink-mid">{`Barcode ${food.barcode}`}</Text>
      ) : null}
      {/* jscpd:ignore-start: Add food's fields too; forms/form-page and forms/first-fault-shown keep
          a page's fields where its FormPage and useFirstFault are, so neither page hands them out. */}
      {FOOD_FIELDS.map(([name, label]) => (
        <View key={name} onLayout={onLayoutOf(name)}>
          <FormField
            control={control}
            name={name}
            label={label}
            keyboardType={name === 'name' ? undefined : 'decimal-pad'}
          />
        </View>
      ))}
      {/* jscpd:ignore-end */}
      {moves.length > 0 ? (
        <View className="overflow-hidden rounded-card bg-surface-lift">
          <Text className="px-grid-2 pt-grid-2 font-language-bold text-body text-ink">
            {`Also updates ${moves.length} ${moves.length === 1 ? 'recipe' : 'recipes'}`}
          </Text>
          {/* The three that move most, and the rest on Show all, as the Weekly reviews card has it. */}
          {(allMoves ? moves : moves.slice(0, 3)).map((move) => (
            <Row
              key={move.id}
              name={shownName(move.name)}
              detail={move.before === undefined ? '' : `was ${kcal(move.before)} per ${grams(100)}`}
              figure={move.after === undefined ? '' : kcal(move.after)}
              spoken={shownName(move.name)}
            />
          ))}
          {moves.length > 3 ? (
            <ShowAll
              label={allMoves ? 'Show less' : `Show all ${moves.length}`}
              opens={allMoves ? 'up' : 'down'}
              onPress={() => setAllMoves(!allMoves)}
            />
          ) : null}
        </View>
      ) : null}
      <FormTags control={control} />
    </FormPage>
  );
}

/** Edit food, presented as every form is, from a Food's row on Foods (DESIGN.md, *Lists and rows*). */
export default function EditFood() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { foods, readAgain } = useFoods();
  if (foods === 'unreadable') {
    return (
      <UnreadablePage
        title="Edit food"
        words="Couldn’t load your foods"
        onCancel={() => router.back()}
        onRetry={() => void readAgain()}
      />
    );
  }
  const food = Array.isArray(foods) ? foods.find((f) => String(f.id) === id) : undefined;
  // A link can put another food on this page, and what was typed is not of it.
  return food ? <EditForm key={food.id} food={food} /> : null;
}
