import { SymbolView } from 'expo-symbols';
import { Pressable, View } from 'react-native';

import { Input } from './Input';
import { useTint } from './useTint';

const SEARCH = { ios: 'magnifyingglass', android: 'search' } as const;
const CLEAR = { ios: 'xmark.circle.fill', android: 'cancel' } as const;

/** A field that narrows a list as it is typed in, with a magnifying glass before what is typed. */
export function FilterField({
  query,
  onChange,
}: {
  query: string;
  onChange: (query: string) => void;
}) {
  const tint = useTint();
  return (
    <View className="justify-center">
      <View pointerEvents="none" className="absolute left-3 z-10">
        <SymbolView name={SEARCH} size={18} tintColor={tint['ink-mid']} />
      </View>
      <Input
        accessibilityLabel="Filter foods"
        placeholder="Filter foods"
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
          <SymbolView name={CLEAR} size={20} tintColor={tint['ink-mid']} />
        </Pressable>
      ) : null}
    </View>
  );
}
