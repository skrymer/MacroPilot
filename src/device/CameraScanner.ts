import { Camera, PermissionStatus } from 'expo-camera';
import { router } from 'expo-router';
import { Linking } from 'react-native';

import type { CameraAccess, Scanner } from './Scanner';

/** The phone's camera, through `expo-camera`, and the scanner page around it (ADR 0017). */
export class CameraScanner implements Scanner {
  /** The system asks only the first time; after a refusal it answers without asking again. */
  async camera(): Promise<CameraAccess> {
    const { status } = await Camera.requestCameraPermissionsAsync();
    return status === PermissionStatus.GRANTED ? 'granted' : 'refused';
  }

  private settled: (barcode: string | undefined) => void = () => {};
  /** The scan the page is open for: one asked for again meanwhile, by a double tap, is that one. */
  private open?: Promise<string | undefined>;

  scan(): Promise<string | undefined> {
    if (this.open) return this.open;
    this.open = new Promise<string | undefined>((resolve) => {
      this.settled = resolve;
    });
    router.push('/scanner');
    return this.open;
  }

  settle(barcode?: string): void {
    this.settled(barcode);
    this.open = undefined;
  }

  async openSettings(): Promise<void> {
    await Linking.openSettings();
  }
}
