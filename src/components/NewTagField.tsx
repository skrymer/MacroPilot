import { useState } from 'react';
import { View } from 'react-native';

import { TAG_NAME_MAX, tagName, tagNameFault } from '@/domain/tag';

import { Button } from './Button';
import { Input } from './Input';
import { Text } from './Text';

/** What a New tag's fault says, under its field. */
const FAULT_WORDS = {
  blank: 'Enter a name for this tag',
  'too long': `A tag name is at most ${TAG_NAME_MAX} characters`,
} as const;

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
        <Text className="font-language text-label text-fault">{FAULT_WORDS[fault]}</Text>
      ) : null}
    </View>
  );
}
