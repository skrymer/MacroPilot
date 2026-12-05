import { SymbolView } from 'expo-symbols';
import { View } from 'react-native';

import { Button } from './Button';
import { Text } from './Text';
import { useTint } from './useTint';

/**
 * Add food's quiet note when the camera is refused, now or before: on `surface-lift`, the camera's
 * sign in `ink-mid`, and *Open Settings* (DESIGN.md, *Asking and telling*).
 */
export function CameraOffNote({ onOpenSettings }: { onOpenSettings: () => void }) {
  const tint = useTint();
  return (
    <View className="gap-grid-1 rounded-card bg-surface-lift p-grid-2">
      <View className="flex-row items-center gap-grid-1">
        <SymbolView
          name={{ ios: 'camera', android: 'photo_camera' }}
          size={20}
          tintColor={tint['ink-mid']}
        />
        <Text className="flex-1 font-language text-label text-ink-mid">Camera access is off</Text>
      </View>
      <Button label="Open Settings" secondary onPress={onOpenSettings} />
    </View>
  );
}
