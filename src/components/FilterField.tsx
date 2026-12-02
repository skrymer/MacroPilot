import { SymbolView } from 'expo-symbols';
import { Pressable, View } from 'react-native';

import { Input } from './Input';
import { CLEAR_SIGN, SEARCH_SIGN } from './signs';
import { useTint } from './useTint';

/**
 * A field that narrows a list as it is typed in, with a magnifying glass before what is typed, and an X
 * that empties it once there is more than blanks in it.
 */
export function FilterField({
  label,
  query,
  onChange,
}: {
  /** Said as its placeholder and to a screen reader. */
  label: string;
  query: string;
  onChange: (query: string) => void;
}) {
  const tint = useTint();
  return (
    <View className="justify-center">
      <View pointerEvents="none" className="absolute left-3 z-10">
        <SymbolView name={SEARCH_SIGN} size={18} tintColor={tint['ink-mid']} />
      </View>
      <Input
        accessibilityLabel={label}
        placeholder={label}
        value={query}
        onChangeText={onChange}
        autoCorrect={false}
        className="border border-edge bg-surface pl-10 pr-12 font-language text-body"
      />
      {query.trim() ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear filter"
          onPress={() => onChange('')}
          className="absolute right-0 min-h-target min-w-target items-center justify-center"
        >
          <SymbolView name={CLEAR_SIGN} size={20} tintColor={tint['ink-mid']} />
        </Pressable>
      ) : null}
    </View>
  );
}
