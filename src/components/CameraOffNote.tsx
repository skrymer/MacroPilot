import { Button } from './Button';
import { QuietNote } from './QuietNote';
import { Text } from './Text';

/**
 * Add food's quiet note when the camera is refused, now or before: the camera's sign, and *Open
 * Settings* (DESIGN.md, *Asking and telling*).
 */
export function CameraOffNote({ onOpenSettings }: { onOpenSettings: () => void }) {
  return (
    <QuietNote
      sign={{ ios: 'camera', android: 'photo_camera' }}
      title={
        <Text className="flex-1 font-language text-label text-ink-mid">Camera access is off</Text>
      }
    >
      <Button label="Open Settings" secondary onPress={onOpenSettings} />
    </QuietNote>
  );
}
