import { useRouter } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { CommonFoodsCard } from '@/components/CommonFoodsCard';
import { FormHeader } from '@/components/FormHeader';
import { useUnderBar } from '@/components/useUnderBar';
import { catalogOffer, COMMON_FOODS } from '@/domain/commonFood';
import { useFoods } from '@/storage/useFoods';

/** The Common foods catalog on a page of its own, from which Add food is filled (DESIGN.md, *Forms*). */
export default function CommonFoods() {
  const router = useRouter();
  const under = useUnderBar();
  const { foods } = useFoods();
  // A Common food already made a Food is left out; over Foods not read, nothing can be offered.
  const offered = catalogOffer(Array.isArray(foods) ? foods : null, COMMON_FOODS, '');
  return (
    <View className="flex-1" style={{ paddingTop: under }}>
      <FormHeader title="Common foods" onCancel={() => router.back()} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-grid-2 px-page py-grid-2"
      >
        {offered ? (
          <CommonFoodsCard title="All common foods" foods={offered} onPick={() => {}} />
        ) : null}
      </ScrollView>
    </View>
  );
}
