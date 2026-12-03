import { SymbolView } from 'expo-symbols';
import { Pressable, View } from 'react-native';

import { FieldFrame } from './FieldFrame';
import { NewTagField } from './NewTagField';
import { CHOSEN_SIGN } from './signs';
import { Text } from './Text';
import { useRipple } from './useRipple';
import { useTint } from './useTint';

/**
 * A Tag that is on or off: on, filled in `accent` with a tick and its name in `on-accent`; off,
 * outlined in `edge` with its name in `ink`; with the platform's press (DESIGN.md, *Forms*).
 */
function TagChip({ name, on, onPress }: { name: string; on: boolean; onPress: () => void }) {
  const tint = useTint();
  const ripple = useRipple(on ? 'on-accent' : 'ink');
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={name}
      onPress={onPress}
      android_ripple={ripple}
      className={`min-h-target min-w-target flex-row items-center gap-1 overflow-hidden rounded-full px-3 ios:active:opacity-60 ${
        on ? 'bg-accent' : 'border border-edge'
      }`}
    >
      {on ? <SymbolView name={CHOSEN_SIGN} size={14} tintColor={tint['on-accent']} /> : null}
      <Text className={`font-language text-label ${on ? 'text-on-accent' : 'text-ink'}`}>
        {name}
      </Text>
    </Pressable>
  );
}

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
        <NewTagField onAdd={onAdd} />
      </View>
    </FieldFrame>
  );
}
