import { useState } from 'react';
import { View } from 'react-native';

import { tagName, tagNameFault } from '@/domain/tag';

import { Button } from './Button';
import { Input } from './Input';
import { TAG_NAME_FAULT_WORDS } from './tagForm';
import { Text } from './Text';

/**
 * A *New tag* field and its *Add*, which hands on the name as a Tag keeps it and clears the field, or
 * says under it what is wrong with the name and keeps it (DESIGN.md, *Forms*).
 */
export function NewTagField({ onAdd }: { onAdd: (name: string) => unknown }) {
  const [typed, setTyped] = useState('');
  const [fault, setFault] = useState<ReturnType<typeof tagNameFault>>();
  const add = async () => {
    const judged = tagNameFault(typed);
    setFault(judged);
    if (judged) return;
    await onAdd(tagName(typed));
    setTyped('');
  };
  return (
    <View className="gap-grid-1">
      <View className="flex-row items-center gap-grid-1">
        <Input
          accessibilityLabel="New tag"
          placeholder="New tag"
          value={typed}
          onChangeText={setTyped}
          // The return key adds, as the reference's field does on Enter.
          onSubmitEditing={() => void add()}
          className="flex-1 border border-edge bg-surface-lift font-language text-body"
        />
        <Button label="Add" secondary onPress={() => void add()} />
      </View>
      {fault ? (
        <Text className="font-language text-label text-fault">{TAG_NAME_FAULT_WORDS[fault]}</Text>
      ) : null}
    </View>
  );
}
