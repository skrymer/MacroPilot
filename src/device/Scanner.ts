/** Whether the camera may be used: asked the first time, and refused after a refusal, now or before. */
export type CameraAccess = 'granted' | 'refused';

/** The camera that reads a product's barcode, on the scanner page (ADR 0017). */
export interface Scanner {
  /** Asks for the camera where the system has not been asked yet; otherwise says what was answered. */
  camera(): Promise<CameraAccess>;
  /** Opens the scanner page: the first barcode it reads, as read, or undefined when it is closed. */
  scan(): Promise<string | undefined>;
  /** From the scanner page: what it read, or nothing when it is closed; ends the scan. */
  settle(barcode?: string): void;
  /** The app's page in the system's settings, where the camera is allowed again. */
  openSettings(): Promise<void>;
}
