import { useLocalSearchParams, useRouter } from 'expo-router';
import { useWatch } from 'react-hook-form';
import { View } from 'react-native';

import {
  foodAsEdited,
  FOOD_FIELD_NAMES,
  FOOD_FIELDS,
  formOfFood,
  taggedFoodForm,
} from '@/components/foodForm';
import { FormField } from '@/components/FormField';
import { FormPage } from '@/components/FormPage';
import { FormTags } from '@/components/FormTags';
import { RecipeMoves } from '@/components/RecipeMoves';
import { tagFieldsOf } from '@/components/tagFields';
import { UnreadablePage } from '@/components/UnreadablePage';
import { Text } from '@/components/Text';
import { useFormDiscard } from '@/components/useDiscard';
import { useSave } from '@/components/useSave';
import { useTrimForm } from '@/components/useTrimForm';
// jscpd:ignore-start: two pages of Foods import alike; nothing to share.
import type { Food } from '@/domain/food';
import { recipeMoves } from '@/domain/recipe';
import { useFoodStore } from '@/storage/FoodStoreContext';
import { useFoods } from '@/storage/useFoods';
import { useRecipes } from '@/storage/useRecipes';
// jscpd:ignore-end

/** The form, given the Food it edits. */
function EditForm({ food }: { food: Food }) {
  const router = useRouter();
  const store = useFoodStore();
  const form = useTrimForm(
    taggedFoodForm,
    { ...formOfFood(food), ...tagFieldsOf(food.tags) },
    FOOD_FIELD_NAMES,
  );
  const {
    control,
    fault,
    scroll,
    onLayoutOf,
    formState: { dirtyFields },
  } = form;
  // Every field but the name is a Macro.
  const macroTyped = FOOD_FIELDS.slice(1).some(([name]) => dirtyFields[name]);
  const watched = useWatch({ control });
  const { recipes } = useRecipes();
  // The Recipes holding it that the Macros typed would move (#395); the domain judges whether they move.
  // Read only once a Macro's field is typed in, so the name and the Tags cost nothing.
  const typed = macroTyped ? taggedFoodForm.safeParse(watched) : undefined;
  const moves =
    typed?.success && Array.isArray(recipes)
      ? recipeMoves(recipes, food, foodAsEdited(typed.data, food).macros)
      : [];
  const letGo = useFormDiscard(form, 'Discard changes?');
  const save = useSave({
    form,
    write: (said) => store.update(food.id, foodAsEdited(said, food), said.chosen),
    failed: 'Could not save food. What you typed is still here.',
    // Saved: what was typed is kept, so nothing asks.
    leave: () => {
      letGo();
      router.back();
    },
  });
  return (
    <FormPage
      title="Edit food"
      onCancel={() => router.back()}
      fault={fault}
      line={
        macroTyped ? (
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
      {/* jscpd:ignore-start: Add food's fields too; forms/form-page keeps a page's fields where its
          FormPage is, so neither page hands them out. */}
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
      <RecipeMoves moves={moves} />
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
