import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { CommonFoodsCard } from '@/components/CommonFoodsCard';
import { FilterField } from '@/components/FilterField';
import { filterWords } from '@/components/filterWords';
import { FormHeader } from '@/components/FormHeader';
import { NothingFound } from '@/components/NothingFound';
import { Unreadable } from '@/components/Unreadable';
import { useUnderBar } from '@/components/useUnderBar';
import { catalogOffer, COMMON_FOODS } from '@/domain/commonFood';
import { useFoods } from '@/storage/useFoods';

/** The Common foods catalog on a page of its own, from which Add food is filled (DESIGN.md, *Forms*). */
export default function CommonFoods() {
  const router = useRouter();
  // Where Add food goes once it is left, handed over by it and back with the pick.
  const { then } = useLocalSearchParams<{ then?: string }>();
  const under = useUnderBar();
  const { foods, readAgain } = useFoods();
  const [query, setQuery] = useState('');
  // A Common food already made a Food is left out; over Foods not read, nothing can be offered.
  const offered = catalogOffer(Array.isArray(foods) ? foods : null, COMMON_FOODS, query);
  const words = filterWords(query, undefined, 'common foods');
  return (
    <View className="flex-1" style={{ paddingTop: under }}>
      <FormHeader title="Common foods" onCancel={() => router.back()} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-grid-2 px-page py-grid-2"
      >
        <FilterField label="Filter common foods" query={query} onChange={setQuery} />
        {foods === 'unreadable' ? (
          <Unreadable words="Couldn’t load your foods" onRetry={() => void readAgain()} />
        ) : null}
        {offered === null ? null : offered.length > 0 ? (
          <CommonFoodsCard
            title={words.heading}
            foods={offered}
            verb="Fill with"
            // Back to the form it was opened from, which fills from the Common food picked.
            onPick={(key) =>
              router.dismissTo({ pathname: '/add-food', params: { common: key, then } })
            }
          />
        ) : (
          <NothingFound words={words.nothingFound} />
        )}
      </ScrollView>
    </View>
  );
}
