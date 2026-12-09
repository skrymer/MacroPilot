import { useRouter } from 'expo-router';
import { Fragment } from 'react';
import { FlatList, View } from 'react-native';

import { Button } from '@/components/Button';
import { CardSlice } from '@/components/CardSlice';
import { Hairline } from '@/components/Hairline';
import { DeletableRow } from '@/components/DeletableRow';
import { FoodRow } from '@/components/FoodRow';
import { FoodsNotice } from '@/components/FoodsNotice';
import { TagPills } from '@/components/TagPills';
import { RecipeRow } from '@/components/RecipeRow';
import { Unreadable } from '@/components/Unreadable';
import { useDelete } from '@/components/useDelete';
import { useFailedInView } from '@/components/useFailedInView';
import type { Food } from '@/domain/food';
import { isWeighable, isWeighed, type Recipe } from '@/domain/recipe';
import { shownName } from '@/domain/shownName';
import { useFoodStore } from '@/storage/FoodStoreContext';
import { useFoods } from '@/storage/useFoods';
import { useRecipeStore } from '@/storage/RecipeStoreContext';
import { useRecipes } from '@/storage/useRecipes';

const FAILED = 'Could not delete food';

export default function Foods() {
  const router = useRouter();
  const store = useFoodStore();
  const { foods, readAgain } = useFoods();
  const listed = Array.isArray(foods) ? foods : [];
  // A Recipe is kept as it goes, and is Not weighed yet until its Cooked weight is in.
  const { recipes, readAgain: readRecipesAgain } = useRecipes();
  const kept = Array.isArray(recipes) ? recipes : [];
  // A Recipe weighed is a Food, listed as one with what it makes; only one Not weighed yet has a row.
  const recipeRows = kept.filter((recipe) => !isWeighed(recipe));
  const made = new Map(
    kept
      .filter(isWeighed)
      .map(({ id, foodId, cookedGrams, ingredients }) => [
        foodId,
        { recipe: id, ingredients: ingredients.length, cookedGrams },
      ]),
  );
  const deletion = useDelete<Food>({
    question: ({ name }) => ({
      title: 'Delete this food?',
      message: `${shownName(name)} will be removed from your catalog.`,
    }),
    remove: ({ id }) => store.delete(id),
    failed: FAILED,
    onDeleted: readAgain,
  });
  const recipeStore = useRecipeStore();
  const recipeDeletion = useDelete<Recipe>({
    question: ({ name }) => ({
      title: 'Delete this recipe?',
      message: `${shownName(name)} will be removed from your catalog.`,
    }),
    remove: ({ id }) => recipeStore.delete(id),
    failed: 'Could not delete recipe',
    onDeleted: readRecipesAgain,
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
        <CardSlice
          first={index === 0 && recipeRows.length === 0}
          last={index === listed.length - 1}
        >
          <DeletableRow
            ref={item.id === deletion.fault?.id ? faultInView.row : undefined}
            onDelete={() => void deletion.begin(item)}
            fault={deletion.faultOn(item.id)}
            // A weighed Recipe's Macros are its Ingredients', so it opens its page, never Edit food (#394).
            onPress={() => {
              const recipe = made.get(item.id)?.recipe;
              router.navigate(
                recipe === undefined
                  ? { pathname: '/edit-food', params: { id: item.id } }
                  : { pathname: '/recipe', params: { id: recipe } },
              );
            }}
          >
            {(press) => (
              <>
                <FoodRow
                  food={item}
                  onOpen={press}
                  onDelete={() => void deletion.begin(item)}
                  made={made.get(item.id)}
                />
                <TagPills food={item} />
              </>
            )}
          </DeletableRow>
        </CardSlice>
      )}
      contentContainerClassName="px-page py-grid-2"
      ItemSeparatorComponent={Hairline}
      ListHeaderComponent={
        <View>
          {listed.length > 0 ? (
            <View className="pb-grid-2">
              {/* Not `push`, which opens a second form over the first when it is pressed twice. */}
              <Button label="Add food" onPress={() => router.navigate('/add-food')} />
              <View className="mt-grid-1">
                <Button
                  label="Add recipe"
                  secondary
                  onPress={() => router.navigate('/add-recipe')}
                />
              </View>
            </View>
          ) : null}
          {recipes === 'unreadable' ? (
            <View className="pb-grid-2">
              <Unreadable
                words="Couldn’t load your recipes"
                onRetry={() => void readRecipesAgain()}
              />
            </View>
          ) : null}
          {/* A Recipe is listed whatever Foods are left, its Ingredients kept though Retired, as the
              first rows of the foods' one card. */}
          {/* One slice under every Recipe row, on the card's surface, or a pixel of ground shows
              between two at fractional heights (DESIGN.md, Lists and rows); with none it is empty. */}
          <CardSlice first last={listed.length === 0}>
            {recipeRows.map((recipe, i) => (
              <Fragment key={recipe.id}>
                {i > 0 ? <Hairline /> : null}
                <DeletableRow
                  onDelete={() => void recipeDeletion.begin(recipe)}
                  fault={recipeDeletion.faultOn(recipe.id)}
                  // One with no Ingredient left has nothing to weigh: it opens step 1, to add one (#393).
                  onPress={() =>
                    router.navigate({
                      pathname: isWeighable(recipe) ? '/weigh-recipe' : '/add-recipe',
                      params: { recipe: recipe.id },
                    })
                  }
                >
                  {(press) => (
                    <RecipeRow
                      recipe={recipe}
                      onWeigh={press}
                      onDelete={() => void recipeDeletion.begin(recipe)}
                    />
                  )}
                </DeletableRow>
              </Fragment>
            ))}
            {recipeRows.length > 0 && listed.length > 0 ? <Hairline /> : null}
          </CardSlice>
        </View>
      }
      ListEmptyComponent={<FoodsNotice foods={foods} readAgain={readAgain} />}
    />
  );
}
