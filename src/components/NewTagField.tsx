import { useState } from 'react';
import { View } from 'react-native';

import { tagName, tagNameFault } from '@/domain/tag';

import { Button } from './Button';
import { Input } from './Input';
import { TAG_NAME_FAULT_WORDS } from './tagForm';
import { Text } from './Text';

/**
 * A *New tag* field and its *Add*, which hands on the name as a Tag keeps it and clears the field, or
 * says under it what is wrong with the name, or that the add failed (`failed`), and keeps it
 * (DESIGN.md, *Forms*).
 */
export function NewTagField({
  onAdd,
  failed = 'Could not add tag',
  typed: held,
  onType,
}: {
  onAdd: (name: string) => unknown;
  failed?: string;
  /** The text, when a form holds it; the field holds its own otherwise. */
  typed?: string;
  onType?: (typed: string) => void;
}) {
  const [own, setOwn] = useState('');
  const typed = held ?? own;
  const setTyped = onType ?? setOwn;
  const [fault, setFault] = useState<string>();
  const add = async () => {
    const judged = tagNameFault(typed);
    setFault(judged && TAG_NAME_FAULT_WORDS[judged]);
    if (judged) return;
    try {
      await onAdd(tagName(typed));
    } catch {
      setFault(failed);
      return;
    }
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
      {fault ? <Text className="font-language text-label text-fault">{fault}</Text> : null}
    </View>
  );
}
