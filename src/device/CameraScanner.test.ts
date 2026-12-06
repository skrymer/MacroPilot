import { Camera, PermissionStatus } from 'expo-camera';
import { router } from 'expo-router';
import { Linking } from 'react-native';

import { CameraScanner } from './CameraScanner';

describe('CameraScanner', () => {
  afterEach(() => jest.restoreAllMocks());

  it.each([
    [PermissionStatus.GRANTED, 'granted'],
    [PermissionStatus.DENIED, 'refused'],
    [PermissionStatus.UNDETERMINED, 'refused'],
  ])('gives the camera as %s when the system answers so, %s', async (status, access) => {
    // Given a phone that answers the camera's question so, now or from before
    jest.spyOn(Camera, 'requestCameraPermissionsAsync').mockResolvedValue({
      status,
      granted: status === 'granted',
      canAskAgain: false,
      expires: 'never',
    });

    // When the camera is asked for
    const answered = await new CameraScanner().camera();

    // Then that is the access
    expect(answered).toBe(access);
  });

  it('opens the app’s own page in the system’s settings', async () => {
    // Given a phone whose settings open on the app's page
    let shown = false;
    jest.spyOn(Linking, 'openSettings').mockImplementation(async () => {
      shown = true;
    });

    // When the settings are asked for
    await new CameraScanner().openSettings();

    // Then the app's page is showing
    expect(shown).toBe(true);
  });

  it('opens the scanner page, and gives what the page hands back', async () => {
    // Given the routes, which show the page pushed
    let showing = '';
    jest.spyOn(router, 'push').mockImplementation((href) => {
      showing = String(href);
    });
    const scanner = new CameraScanner();

    // When a scan begins, and the page hands back the barcode on a pot of Skyr
    const scanned = scanner.scan();
    const opened = showing;
    scanner.settle('5711953068881');

    // Then the scanner page was open, and the scan gives that barcode
    expect(opened).toBe('/scanner');
    await expect(scanned).resolves.toBe('5711953068881');
  });

  it('opens the page once when a scan is asked for twice before it is over, and gives both its read', async () => {
    // Given the routes, which count the pages pushed
    let pushed = 0;
    jest.spyOn(router, 'push').mockImplementation(() => {
      pushed += 1;
    });
    const scanner = new CameraScanner();

    // When a scan is asked for twice, as a double tap on Scan barcode does, and the page reads a barcode
    const first = scanner.scan();
    const second = scanner.scan();
    scanner.settle('5711953068881');

    // Then one page was opened, and both scans give the barcode
    expect(pushed).toBe(1);
    await expect(Promise.all([first, second])).resolves.toEqual(['5711953068881', '5711953068881']);
  });

  it('opens the page again for a scan asked for after the last is over', async () => {
    // Given a scan that read Skyr's barcode, the routes counting the pages pushed
    let pushed = 0;
    jest.spyOn(router, 'push').mockImplementation(() => {
      pushed += 1;
    });
    const scanner = new CameraScanner();
    const first = scanner.scan();
    scanner.settle('5711953068881');
    await first;

    // When another scan is asked for, as Scan again does, and its page reads another barcode
    const again = scanner.scan();
    scanner.settle('4006381333931');

    // Then the page was opened twice, and the new scan gives the new barcode
    expect(pushed).toBe(2);
    await expect(again).resolves.toBe('4006381333931');
  });
});
