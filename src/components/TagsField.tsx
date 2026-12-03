import { useState } from 'react';
import { View } from 'react-native';

import { TAG_NAME_MAX, tagName, tagNameFault } from '@/domain/tag';

import { Button } from './Button';
import { FieldFrame } from './FieldFrame';
import { Input } from './Input';
import { TagChip } from './TagChip';
import { Text } from './Text';

/** What a New tag's fault says, under its field. */
const FAULT_WORDS = {
  blank: 'Enter a name for this tag',
  'too long': `A tag name is at most ${TAG_NAME_MAX} characters`,
} as const;

/**
 * A form's *Tags, optional*: every Tag as a chip, wrapped, each turned on and off by a press; under
 * them a *New tag* field whose *Add* puts the tag on at once (DESIGN.md, *Forms*).
 */
export function TagsField({
  offered,
  chosen,
  onToggle,
  onAdd,
}: {
  offered: readonly string[];
  chosen: readonly string[];
  onToggle: (name: string) => void;
  onAdd: (name: string) => void;
}) {
  const [typed, setTyped] = useState('');
  const [fault, setFault] = useState<ReturnType<typeof tagNameFault>>();
  const add = () => {
    const judged = tagNameFault(typed);
    setFault(judged);
    if (judged) return;
    onAdd(tagName(typed));
    setTyped('');
  };
  return (
    <FieldFrame label="Tags, optional">
      <View className="gap-grid-1">
        <View className="flex-row flex-wrap gap-grid-1">
          {offered.map((name) => (
            <TagChip
              key={name}
              name={name}
              on={chosen.includes(name)}
              onPress={() => onToggle(name)}
            />
          ))}
        </View>
        <View className="flex-row items-center gap-grid-1">
          <Input
            accessibilityLabel="New tag"
            placeholder="New tag"
            value={typed}
            onChangeText={setTyped}
            // The return key adds, as the reference's field does on Enter.
            onSubmitEditing={add}
            className="flex-1 border border-edge bg-surface-lift font-language text-body"
          />
          <Button label="Add" secondary onPress={add} />
        </View>
        {fault ? (
          <Text className="font-language text-label text-fault">{FAULT_WORDS[fault]}</Text>
        ) : null}
      </View>
    </FieldFrame>
  );
}
