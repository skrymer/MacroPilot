import { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Button } from '@/components/Button';
import { ListHeading, HEADING_ICON } from '@/components/CardHeading';
import { FieldFrame } from '@/components/FieldFrame';
import { Input } from '@/components/Input';
import { Hairline } from '@/components/Hairline';
import { Row } from '@/components/Row';
import { useReading } from '@/storage/useReading';
import { useTagStore } from '@/storage/TagStoreContext';

/** *1 food*, *6 foods*, *0 foods*: how many foods carry a Tag. */
const foodCount = (n: number) => (n === 1 ? '1 food' : `${n} foods`);

/** The *New tag* field and its *Add*, in a card of their own; a blank name adds nothing. */
function NewTag({ onAdd }: { onAdd: (name: string) => Promise<unknown> }) {
  const [name, setName] = useState('');
  return (
    <View className="rounded-card bg-surface p-grid-2">
      <FieldFrame label="New tag">
        <View className="flex-row items-center gap-grid-1">
          <Input
            accessibilityLabel="New tag"
            value={name}
            onChangeText={setName}
            className="flex-1 border border-edge bg-surface-lift font-language text-body"
          />
          <Button
            label="Add"
            secondary
            onPress={async () => {
              await onAdd(name);
              setName('');
            }}
          />
        </View>
      </FieldFrame>
    </View>
  );
}

/** Manage tags, pushed from Foods' bar (DESIGN.md, *Lists and rows*). */
export default function ManageTags() {
  const store = useTagStore();
  const list = useCallback(() => store.list(), [store]);
  const { found: tags, readAgain } = useReading(list);
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerClassName="gap-grid-2 px-page py-grid-2"
    >
      <NewTag
        onAdd={async (name) => {
          await store.add(name);
          await readAgain();
        }}
      />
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
