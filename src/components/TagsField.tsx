import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { TAG_NAME_MAX, tagName, tagNameFault } from '@/domain/tag';

import { Button } from './Button';
import { FieldFrame } from './FieldFrame';
import { Input } from './Input';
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
  return (
    <FieldFrame label="Tags, optional">
      <View className="gap-grid-1">
        <View className="flex-row flex-wrap gap-grid-1">
          {offered.map((name) => (
            <Pressable
              key={name}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: chosen.includes(name) }}
              accessibilityLabel={name}
              onPress={() => onToggle(name)}
              className="min-h-target min-w-target flex-row items-center rounded-full border border-edge px-3"
            >
              <Text className="font-language text-label text-ink">{name}</Text>
            </Pressable>
          ))}
        </View>
        <View className="flex-row items-center gap-grid-1">
          <Input
            accessibilityLabel="New tag"
            placeholder="New tag"
            value={typed}
            onChangeText={setTyped}
            className="flex-1 border border-edge bg-surface-lift font-language text-body"
          />
          <Button
            label="Add"
            secondary
            onPress={() => {
              const judged = tagNameFault(typed);
              setFault(judged);
              if (judged) return;
              onAdd(tagName(typed));
              setTyped('');
            }}
          />
        </View>
        {fault ? (
          <Text className="font-language text-label text-fault">{FAULT_WORDS[fault]}</Text>
        ) : null}
      </View>
    </FieldFrame>
  );
}
