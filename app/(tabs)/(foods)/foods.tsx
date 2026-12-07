import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, View } from 'react-native';

import { Button } from '@/components/Button';
import { CardSlice } from '@/components/CardSlice';
import { Hairline } from '@/components/Hairline';
import { DeletableRow } from '@/components/DeletableRow';
import { FoodRow } from '@/components/FoodRow';
import { FoodsNotice } from '@/components/FoodsNotice';
import { TagPills } from '@/components/TagPills';
import { Text } from '@/components/Text';
import { useDelete } from '@/components/useDelete';
import { useFailedInView } from '@/components/useFailedInView';
import type { Food } from '@/domain/food';
import { shownName } from '@/domain/shownName';
import { useFoodStore } from '@/storage/FoodStoreContext';
import { useRecipeStore } from '@/storage/RecipeStoreContext';
import { useFoods } from '@/storage/useFoods';
import { useReading } from '@/storage/useReading';

const FAILED = 'Could not delete food';

export default function Foods() {
  const router = useRouter();
  const store = useFoodStore();
  const { foods, readAgain } = useFoods();
  const listed = Array.isArray(foods) ? foods : [];
  // A Recipe is kept as it goes, and is Not weighed yet until its Cooked weight is in.
  const recipeStore = useRecipeStore();
  const listRecipes = useCallback(() => recipeStore.list(), [recipeStore]);
  const { found: recipes } = useReading(listRecipes);
  const deletion = useDelete<Food>({
    question: ({ name }) => ({
      title: 'Delete this food?',
      message: `${shownName(name)} will be removed from your catalog.`,
    }),
    remove: ({ id }) => store.delete(id),
    failed: FAILED,
    onDeleted: readAgain,
  });
  const faultInView = useFailedInView(listed, deletion.fault);
  return (
    // The page's root and there from the start, or iOS finds no list to keep clear of its bars.
    <FlatList
      {...faultInView.list}
      // iOS's large title follows the scroll only with the insets its bars ask for.
      contentInsetAdjustmentBehavior="automatic"
      data={listed}
      keyExtractor={({ id }) => String(id)}
      renderItem={({ item, index }) => (
        <CardSlice first={index === 0} last={index === listed.length - 1}>
          <DeletableRow
            ref={item.id === deletion.fault?.id ? faultInView.row : undefined}
            onDelete={() => void deletion.begin(item)}
            fault={deletion.faultOn(item.id)}
          >
            <FoodRow
              food={item}
              onOpen={() => router.navigate({ pathname: '/edit-food', params: { id: item.id } })}
              onDelete={() => void deletion.begin(item)}
            />
            <TagPills food={item} />
          </DeletableRow>
        </CardSlice>
      )}
      contentContainerClassName="px-page py-grid-2"
      ItemSeparatorComponent={Hairline}
      ListHeaderComponent={
        listed.length > 0 ? (
          <View className="pb-grid-2">
            {/* Not `push`, which opens a second form over the first when it is pressed twice. */}
            <Button label="Add food" onPress={() => router.navigate('/add-food')} />
            <View className="mt-grid-1">
              <Button label="Add recipe" secondary onPress={() => router.navigate('/add-recipe')} />
            </View>
            {Array.isArray(recipes)
              ? recipes.map(({ id, name, ingredients }) => {
                  const shown = shownName(name);
                  const count = `${ingredients.length} ${ingredients.length === 1 ? 'ingredient' : 'ingredients'}`;
                  return (
                    <View
                      key={id}
                      className="mt-grid-2 gap-grid-1 rounded-card bg-surface p-grid-2"
                    >
                      <View
                        accessible
                        accessibilityLabel={`${shown}, Recipe, ${count}, Not weighed yet`}
                      >
                        <Text className="font-language text-body text-ink">{shown}</Text>
                        <Text className="font-language text-label text-ink-mid">
                          {`Recipe · ${count} · Not weighed yet`}
                        </Text>
                      </View>
                      <Button label="Weigh it" secondary onPress={() => undefined} />
                    </View>
                  );
                })
              : null}
          </View>
        ) : undefined
      }
      ListEmptyComponent={<FoodsNotice foods={foods} readAgain={readAgain} />}
    />
  );
}
