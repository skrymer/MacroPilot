import { Camera, PermissionStatus } from 'expo-camera';
import { Linking } from 'react-native';

import type { CameraAccess, Scanner } from './Scanner';

/** The phone's camera, through `expo-camera`, and the scanner page around it (ADR 0017). */
export class CameraScanner implements Scanner {
  /** The system asks only the first time; after a refusal it answers without asking again. */
  async camera(): Promise<CameraAccess> {
    const { status } = await Camera.requestCameraPermissionsAsync();
    return status === PermissionStatus.GRANTED ? 'granted' : 'refused';
  }

  scan(): Promise<string | undefined> {
    return Promise.resolve(undefined);
  }

  async openSettings(): Promise<void> {
    await Linking.openSettings();
  }
}
