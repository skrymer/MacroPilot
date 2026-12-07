import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useController, useForm } from 'react-hook-form';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { foodAsEdited, FOOD_FIELDS, formOfFood, taggedFoodForm } from '@/components/foodForm';
import { formFault } from '@/components/formFault';
import { FormField } from '@/components/FormField';
import { FormHeader } from '@/components/FormHeader';
import { FormPage } from '@/components/FormPage';
import { Unreadable } from '@/components/Unreadable';
import { TagsField } from '@/components/TagsField';
import { Text } from '@/components/Text';
import { useDiscard } from '@/components/useDiscard';
import { useFirstFault } from '@/components/useFirstFault';
import { toggled } from '@/components/toggled';
import { useSave } from '@/components/useSave';
import type { Food } from '@/domain/food';
import { tagAdded } from '@/domain/tag';
import { useFoodStore } from '@/storage/FoodStoreContext';
import { useFoods } from '@/storage/useFoods';
import { useTags } from '@/storage/useTags';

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
    resolver: zodResolver(taggedFoodForm),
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
      <TagsField
        offered={offered}
        chosen={chosen}
        typed={newTag}
        onType={typeNewTag}
        onAdd={(typed) => {
          const next = tagAdded(offered, chosen, added, typed);
          setAdded(next.added);
          choose(next.chosen);
        }}
        onToggle={(name) => choose(toggled(chosen, name))}
      />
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
      <SafeAreaView edges={['bottom', 'left', 'right']} className="flex-1 bg-ground">
        <FormHeader title="Edit food" onCancel={() => router.back()} />
        {/* iOS's bar is glass over the sheet, and what stands under it is hidden unless inset for it. */}
        <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerClassName="p-page">
          <Unreadable words="Couldn’t load your foods" onRetry={() => void readAgain()} />
        </ScrollView>
      </SafeAreaView>
    );
  }
  const food = Array.isArray(foods) ? foods.find((f) => String(f.id) === id) : undefined;
  // A link can put another food on this page, and what was typed is not of it.
  return food ? <EditForm key={food.id} food={food} /> : null;
}
