import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { ListHeading, HEADING_ICON } from '@/components/CardHeading';
import { DeletableRow } from '@/components/DeletableRow';
import { FieldFrame } from '@/components/FieldFrame';
import { Hairline } from '@/components/Hairline';
import { NewTagField } from '@/components/NewTagField';
import { TagRow } from '@/components/TagRow';
import { deleteTagQuestion } from '@/components/tagWords';
import { Text } from '@/components/Text';
import { Unreadable } from '@/components/Unreadable';
import { useDelete } from '@/components/useDelete';
import type { CountedTag } from '@/storage/TagStore';
import { useTagStore } from '@/storage/TagStoreContext';
import { useTags } from '@/storage/useTags';

/** Manage tags, pushed from Foods' bar (DESIGN.md, *Lists and rows*). */
export default function ManageTags() {
  const store = useTagStore();
  const { tags, readAgain } = useTags();
  const deletion = useDelete<CountedTag>({
    question: deleteTagQuestion,
    remove: ({ id }) => store.delete(id),
    failed: 'Could not delete tag',
    onDeleted: readAgain,
  });
  const [typed, setTyped] = useState('');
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
  const shown = Array.isArray(tags) ? tags : [];
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerClassName="gap-grid-2 px-page py-grid-2"
    >
      <View className="rounded-card bg-surface p-grid-2">
        <FieldFrame label="New tag">
          <NewTagField
            typed={typed}
            onType={setTyped}
            onAdd={async (name) => {
              await store.add(name);
              await readAgain();
            }}
          />
        </FieldFrame>
      </View>
      <View className="overflow-hidden rounded-card bg-surface">
        <ListHeading title="Tags" icon={HEADING_ICON.tags} />
        {shown.map((tag) => {
          const remove = () => void deletion.begin(tag);
          return (
            <View key={tag.id}>
              <Hairline />
              <DeletableRow
                onDelete={remove}
                fault={tag.id === deletion.fault?.id ? deletion.fault.why : undefined}
              >
                <TagRow
                  name={tag.name}
                  foods={tag.foods}
                  onPress={() =>
                    router.navigate({ pathname: '/rename-tag', params: { id: tag.id } })
                  }
                  onDelete={remove}
                />
              </DeletableRow>
            </View>
          );
        })}
        {tags !== 'unread' && shown.length === 0 ? (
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
