# A barcode is scanned by our own CameraView screen, and never typed

This supersedes [`0016`](./0016-a-barcode-is-scanned-by-the-system-scanner-never-typed.md)'s choice of the system's scanner, the same day it was made, on what a spike and three pieces of research found on 5 December 2026. 0016's other decision stands and is restated here: a barcode is never typed.

## The decision

**The scanner is a full-screen page of our own around `expo-camera`'s `CameraView`**, with `barcodeScannerSettings` set to EAN-13, EAN-8, UPC-A and UPC-E, reading the first barcode it sees. `expo-camera` is one of the packages the SDK pins ([`0006`](./0006-dependencies-follow-the-sdk-and-upgrades-are-triggered.md)). It is one component on both platforms, so the page, its code and its tests are one:

- **On iOS** it reads barcodes with Apple's own `AVCaptureMetadataOutput` (`expo-camera`, `ios/Current/BarcodeScanner.swift`).
- **On Android** it reads them with Google's ML Kit barcode model **bundled in the app** (`com.google.mlkit:barcode-scanning`, about 2.4 MB), so it needs no Play Store, no Play services module and no network.
- **Both ask for the camera**, at the first tap of *Scan barcode* and never before. A refusal is a state on Add food with *Open Settings*, never an alert (platform-conventions).
- **The page's look** (the viewfinder, the way out, the torch) is a new screen, so it gets a `/prototype` the user judges, checked against HIG and Material first.

**A barcode is never typed** (the user's word, 5 December 2026: *the user would never enter it*). Add food has *Scan barcode* at the top of its card, and no barcode field and no *Look up*, departing from the reference. Someone who cannot scan fills the food in from its label.

**Verification, with a real decode and no person.** The Android emulator's camera can show a still image: booted with `-camera-back imagefile:<png>`, headless, `CameraView` read a drawn EAN-13 (`5711953068881`) on the `google_apis` AVD, the one with `adb root` that the clock moves need. Two quirks, reproduced every time:

- **The image is read once, at boot.** Another barcode means a reboot, about a minute. So most flows use a development-only scripted scanner through the `Scanner` port, and one flow does the real decode ([`0011`](./0011-happy-paths-and-what-jest-cannot-drive-are-maestro-flows.md)).
- **The preview shows only the left half of the frame.** A 640×480 image with the barcode centred in its left half, at 2 px a module, decodes; one centred in the whole frame does not.

Only the iPhone shows iOS's camera prompt and a real label's decode, so the epic's iOS script walks them ([`0004`](./0004-an-issue-is-verified-on-the-emulator-and-an-epic-on-the-iphone.md)).

## Alternatives rejected

- **The system's scanner, `CameraView.launchScanner`** (0016): Apple's `DataScannerViewController`, Google's code scanner. It needs no screen of ours and asks Android for no camera. Rejected:
  - On Android, `expo-camera` refuses it outright without the Play Store app (`GOOGLE_PLAY_STORE_PACKAGE = "com.android.vending"`), and Google's module downloads through the Play Store on first use. Our logcat showed the download failing on a `google_apis` image, even with a Google account signed in.
  - So the emulator would need a second AVD on a Play Store image. That image refuses `adb root`, so it could not run the clock moves.
  - No automated flow could decode with it.
  - On a phone without the Play Store, or offline at its first scan, it fails.
- **react-native-vision-camera 5 with its barcode package.** It uses the same bundled ML Kit, but adds three native packages outside the SDK's pins and has no Expo config plugin.
- **expo-barcode-scanner.** Deprecated in 2024 and gone from SDK 58.
- **The reference's typed barcode as a fallback.** Nobody types a thirteen-digit number to save typing four figures.

## Consequences

- `expo-camera` brings a new iOS development build: the first native package since epic 1. Its config plugin carries the iOS camera purpose string, with no microphone and no `RECORD_AUDIO`.
- Android asks for the camera, which the system scanner would not have.
- The page is ours to keep within both platforms' conventions: a way out, the torch, and text that grows to double ([`0007`](./0007-figures-are-fixed-size-and-text-scales-to-double.md)).
- The emulator needs no Google account for scanning. The account signed in on the AVD for 0016, and its golden copy, do no harm and are not relied on.
