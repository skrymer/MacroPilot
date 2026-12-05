import type { CameraAccess, Scanner } from './Scanner';

/** For tests: a `Scanner` whose page stays open until the test reads a barcode or closes it. */
export class ScriptedScanner implements Scanner {
  private settle: (barcode: string | undefined) => void = () => {};

  async camera(): Promise<CameraAccess> {
    return 'granted';
  }

  scan(): Promise<string | undefined> {
    return new Promise((resolve) => {
      this.settle = resolve;
    });
  }

  async openSettings(): Promise<void> {}

  /** The open page reads `barcode`, and closes. */
  read(barcode: string): void {
    this.settle(barcode);
  }
}
