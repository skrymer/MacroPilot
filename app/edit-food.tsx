import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useController, useForm } from 'react-hook-form';
import { View } from 'react-native';
import { z } from 'zod';

import { grams } from '@/components/figures';
import { foodAsEdited, foodForm, formOfFood } from '@/components/foodForm';
import { formFault } from '@/components/formFault';
import { FormField } from '@/components/FormField';
import { FormPage } from '@/components/FormPage';
import { TagsField } from '@/components/TagsField';
import { Text } from '@/components/Text';
import { useDiscard } from '@/components/useDiscard';
import { useFirstFault } from '@/components/useFirstFault';
import { toggled } from '@/components/toggled';
import { useSave } from '@/components/useSave';
import type { Food } from '@/domain/food';
import { knownTag } from '@/domain/tag';
import { useFoodStore } from '@/storage/FoodStoreContext';
import { useFoods } from '@/storage/useFoods';
import { useTags } from '@/storage/useTags';

const FIELDS = [
  ['name', 'Name'],
  ['protein', `Protein per ${grams(100)}`],
  ['carbohydrate', `Carbohydrate per ${grams(100)}`],
  ['fat', `Fat per ${grams(100)}`],
  ['fibre', `Fibre per ${grams(100)}, optional`],
  ['abv', 'Alcohol % volume, optional'],
] as const;

// The chosen Tags are the form's, so leaving after changing only them asks too.
const editFoodForm = foodForm.extend({
  chosen: z.array(z.string()),
  newTags: z.array(z.string()),
  newTag: z.string(),
});

/** The form, given the Food it edits. */
function EditForm({ food }: { food: Food }) {
  const router = useRouter();
  const store = useFoodStore();
  const { tags } = useTags();
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitted, isDirty, isSubmitting, dirtyFields },
  } = useForm({
    mode: 'onTouched',
    resolver: zodResolver(editFoodForm),
    defaultValues: {
      ...formOfFood(food),
      chosen: (food.tags ?? []).map(({ name }) => name),
      newTags: [],
      newTag: '',
    },
  });
  const {
    field: { value: chosen, onChange: choose },
  } = useController({ control, name: 'chosen' });
  // A New tag is kept with the food, so it is offered from here until then.
  const {
    field: { value: added, onChange: setAdded },
  } = useController({ control, name: 'newTags' });
  const {
    field: { value: newTag, onChange: typeNewTag },
  } = useController({ control, name: 'newTag' });
  const offered = [...(Array.isArray(tags) ? tags : []).map(({ name }) => name), ...added];
  // What is being saved is not there to be discarded.
  const letGo = useDiscard(isDirty && !isSubmitting, 'Discard changes?');
  const { scroll, onLayoutOf, show } = useFirstFault(FIELDS.map(([name]) => name));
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
        dirtyFields.protein ||
        dirtyFields.carbohydrate ||
        dirtyFields.fat ||
        dirtyFields.fibre ||
        dirtyFields.abv ? (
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
      {FIELDS.map(([name, label]) => (
        <View key={name} onLayout={onLayoutOf(name)}>
          <FormField
            control={control}
            name={name}
            label={label}
            keyboardType={name === 'name' ? undefined : 'decimal-pad'}
          />
        </View>
      ))}
      <TagsField
        offered={offered}
        chosen={chosen}
        typed={newTag}
        onType={typeNewTag}
        onAdd={(typed) => {
          const kept = knownTag(offered, typed);
          if (!kept) setAdded([...added, typed]);
          const name = kept ?? typed;
          // Keeps the form's Tags free of repeats; a toggle and the store would both bear one.
          if (!chosen.includes(name)) choose([...chosen, name]);
        }}
        onToggle={(name) => choose(toggled(chosen, name))}
      />
    </FormPage>
  );
}

/** Edit food, presented as every form is, from a Food's row on Foods (DESIGN.md, *Lists and rows*). */
export default function EditFood() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { foods } = useFoods();
  const food = Array.isArray(foods) ? foods.find((f) => String(f.id) === id) : undefined;
  return food ? <EditForm food={food} /> : null;
}
