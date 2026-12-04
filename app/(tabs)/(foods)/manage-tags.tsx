import { router } from 'expo-router';
import { useCallback } from 'react';
import { ScrollView, View } from 'react-native';

import { ListHeading, HEADING_ICON } from '@/components/CardHeading';
import { DeletableRow } from '@/components/DeletableRow';
import { FieldFrame } from '@/components/FieldFrame';
import { Hairline } from '@/components/Hairline';
import { NewTagField } from '@/components/NewTagField';
import { Row } from '@/components/Row';
import { Text } from '@/components/Text';
import { Unreadable } from '@/components/Unreadable';
import { useDelete } from '@/components/useDelete';
import type { CountedTag } from '@/storage/TagStore';
import { useReading } from '@/storage/useReading';
import { useTagStore } from '@/storage/TagStoreContext';

/** *1 food*, *6 foods*, *0 foods*: how many foods carry a Tag. */
const foodCount = (n: number) => (n === 1 ? '1 food' : `${n} foods`);

/** Manage tags, pushed from Foods' bar (DESIGN.md, *Lists and rows*). */
export default function ManageTags() {
  const store = useTagStore();
  const list = useCallback(() => store.list(), [store]);
  const { found: tags, readAgain } = useReading(list);
  const deletion = useDelete<CountedTag>({
    title: ({ name }) => `Delete “${name}”?`,
    message: ({ foods }) =>
      foods === 0
        ? 'No foods carry it.'
        : `It comes off ${foodCount(foods)}. The foods stay in your catalog.`,
    remove: ({ id }) => store.delete(id),
    failed: 'Could not delete tag',
    onDeleted: readAgain,
  });
  if (tags === 'unreadable') {
    return (
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerClassName="px-page py-grid-2"
      >
        <Unreadable words="Couldn’t load your tags" onRetry={() => void readAgain()} />
      </ScrollView>
    );
  }
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerClassName="gap-grid-2 px-page py-grid-2"
    >
      <View className="rounded-card bg-surface p-grid-2">
        <FieldFrame label="New tag">
          <NewTagField
            onAdd={async (name) => {
              await store.add(name);
              await readAgain();
            }}
          />
        </FieldFrame>
      </View>
      <View className="overflow-hidden rounded-card bg-surface">
        <ListHeading title="Tags" icon={HEADING_ICON.foods} />
        {(Array.isArray(tags) ? tags : []).map((tag) => (
          <View key={tag.id}>
            <Hairline />
            <DeletableRow
              onDelete={() => void deletion.begin(tag)}
              fault={tag.id === deletion.fault?.id ? deletion.fault.why : undefined}
            >
              <Row
                name={tag.name}
                detail={foodCount(tag.foods)}
                figure=""
                spoken={`${tag.name}, ${foodCount(tag.foods)}`}
                onPress={() => router.navigate({ pathname: '/rename-tag', params: { id: tag.id } })}
                onDelete={() => void deletion.begin(tag)}
              />
            </DeletableRow>
          </View>
        ))}
        {Array.isArray(tags) && tags.length === 0 ? (
          <>
            <Hairline />
            <View className="px-grid-2 py-3">
              <Text className="font-language text-body text-ink-mid">No tags yet.</Text>
            </View>
          </>
        ) : null}
      </View>
    </ScrollView>
  );
}
