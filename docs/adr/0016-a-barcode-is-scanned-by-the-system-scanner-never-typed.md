# A barcode is scanned by the system's scanner, and never typed

**Superseded by [`0017`](./0017-a-barcode-is-scanned-by-our-own-cameraview-screen.md)** (5 December 2026) for how a barcode is scanned: the system's scanner needs the Play Store on Android, which the emulator's image lacks, and no automated flow could decode with it. That a barcode is never typed stands, and is restated there. What follows is kept as it was decided.

Epic 5 scans a product's barcode to fill in Add food. The reference app drew its own camera view in the browser (zxing-wasm, full screen on a phone) beside a field where a barcode could be typed and looked up. This app is native, and both platforms offer a scanner of their own.

## The decision

**The scanner is the system's**, opened through `expo-camera`'s `CameraView.launchScanner`. `expo-camera` is one of the packages the SDK pins ([`0006`](./0006-dependencies-follow-the-sdk-and-upgrades-are-triggered.md)). On iOS this is Apple's `DataScannerViewController` (iOS 16 and later), and on Android Google's code scanner. Each brings its platform's own guidance, highlighting and dismissal, and the app draws no camera screen to prototype, test or keep up.

**A barcode is never typed** (the user's word, 5 December 2026: *the user would never enter it*). Add food has *Scan barcode* at the top of its card and no barcode field and no *Look up*, departing from the reference. Someone who cannot scan fills the food in from its label, as before epic 5.

**What the platforms leave to the app.** These were found by a spike on 4 and 5 December 2026, on the Android emulator and in `expo-camera`'s source:

- **iOS never asks for the camera by itself.** `launchScanner` only checks that the scanner is supported and available, and throws otherwise. So the app asks first, with `requestCameraPermissionsAsync`, and a refusal is a state on Add food with a way to Settings ([platform-conventions](../../.claude/skills/platform-conventions/REFERENCE.md)), never an alert.
- **iOS's scanner reports every recognition and stays open**, so the app closes it on the first barcode. Swiping it away tells the app nothing: there is no cancel to handle on iOS.
- **Android's code scanner needs no camera permission.** It is a module Google Play services downloads on first use, so the first scan needs the network.
- **On Android, `launchScanner` silently does nothing when the scanner is unavailable.** The app checks `isModernBarcodeScannerAvailable` itself and says so on Add food, since there is no field to fall back on.

**Verification.** On the emulator, Play services will not download the scanner without a Google account. So the emulator (AVD `skrymer`) has a throwaway Google account signed in, and each issue is still verified there ([`0004`](./0004-an-issue-is-verified-on-the-emulator-and-an-epic-on-the-iphone.md)). Only the iPhone shows iOS's permission prompt, the refused path, a real decode and the swipe away; the epic's iOS script walks them.

**The account is signed in once, by a person, and never typed again** (the user's word, 5 December 2026: *it should not rely on a human entering the credentials*). The emulator boots cold from the AVD's own disk and nothing wipes it, so the account stays. A golden copy of the AVD, kept outside every checkout, puts it back after a wipe or on a new AVD (drive-emulator, `golden.sh`). A scripted sign-in was rejected: the password would have to be kept where agents read it, and Google meets an automated sign-in on a fresh emulator with a captcha or a verification code often enough that verification would fail at random.

## Alternatives rejected

- **Our own full-screen `CameraView` with barcode scanning.** It works on the emulator with no account and gives full control of the look. Rejected: it adds a camera permission prompt on Android too, and a screen of our own to prototype and keep within both platforms' conventions, for what the system already does.
- **A dedicated scanner library** (VisionCamera with a code scanner, say). A native package outside the SDK's pins, for nothing the system scanner lacks.
- **The reference's typed barcode as a fallback.** Nobody types a thirteen-digit number to save typing four figures.

## Consequences

- `expo-camera` brings a new iOS development build: the first native package since epic 1.
- Scanning needs the network twice on a fresh Android phone's first scan: once for Google's module, and once for Open Food Facts ([`0015`](./0015-the-phone-asks-open-food-facts-directly-foods-first-and-nothing-cached.md)).
- Jest cannot drive either scanner. The scan is reached through a port the screen tests fake, and the scanner itself is checked on the emulator and the iPhone ([`0011`](./0011-happy-paths-and-what-jest-cannot-drive-are-maestro-flows.md)).
