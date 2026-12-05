import { Camera, PermissionStatus } from 'expo-camera';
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
});
