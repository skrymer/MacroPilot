import type { CameraAccess, Scanner } from './Scanner';

/** For tests: a `Scanner` whose page stays open until the test reads a barcode or closes it. */
export class ScriptedScanner implements Scanner {
  /** What the phone answers when the camera is asked for. */
  access: CameraAccess = 'granted';
  private settled: (barcode: string | undefined) => void = () => {};

  async camera(): Promise<CameraAccess> {
    return this.access;
  }

  scan(): Promise<string | undefined> {
    return new Promise((resolve) => {
      this.settled = resolve;
    });
  }

  /** Whether the app's page in the system's settings is showing. */
  settingsShown = false;

  async openSettings(): Promise<void> {
    this.settingsShown = true;
  }

  settle(barcode?: string): void {
    this.settled(barcode);
  }

  /** The open page reads `barcode`, and closes. */
  read(barcode: string): void {
    this.settle(barcode);
  }
}
