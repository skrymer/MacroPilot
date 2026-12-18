import { useRouter } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { CommonFoodsCard } from '@/components/CommonFoodsCard';
import { FormHeader } from '@/components/FormHeader';
import { useUnderBar } from '@/components/useUnderBar';
import { COMMON_FOODS } from '@/domain/commonFood';
import { inNameOrder } from '@/domain/food';

/** The Common foods catalog on a page of its own, from which Add food is filled (DESIGN.md, *Forms*). */
export default function CommonFoods() {
  const router = useRouter();
  const under = useUnderBar();
  return (
    <View className="flex-1" style={{ paddingTop: under }}>
      <FormHeader title="Common foods" onCancel={() => router.back()} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-grid-2 px-page py-grid-2"
      >
        <CommonFoodsCard
          title="All common foods"
          foods={inNameOrder(COMMON_FOODS)}
          onPick={() => {}}
        />
      </ScrollView>
    </View>
  );
}
