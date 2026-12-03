import { useCallback } from 'react';
import { ScrollView, View } from 'react-native';

import { ListHeading, HEADING_ICON } from '@/components/CardHeading';
import { Hairline } from '@/components/Hairline';
import { Row } from '@/components/Row';
import { useReading } from '@/storage/useReading';
import { useTagStore } from '@/storage/TagStoreContext';

/** *1 food*, *6 foods*, *0 foods*: how many foods carry a Tag. */
const foodCount = (n: number) => (n === 1 ? '1 food' : `${n} foods`);

/** Manage tags, pushed from Foods' bar (DESIGN.md, *Lists and rows*). */
export default function ManageTags() {
  const store = useTagStore();
  const list = useCallback(() => store.list(), [store]);
  const { found: tags } = useReading(list);
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerClassName="px-page py-grid-2"
    >
      <View className="overflow-hidden rounded-card bg-surface">
        <ListHeading title="Tags" icon={HEADING_ICON.foods} />
        {(Array.isArray(tags) ? tags : []).map((tag) => (
          <View key={tag.id}>
            <Hairline />
            <Row
              name={tag.name}
              detail={foodCount(tag.foods)}
              figure=""
              spoken={`${tag.name}, ${foodCount(tag.foods)}`}
              onPress={() => {}}
            />
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
