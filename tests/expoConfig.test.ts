import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * The config as the build will see it — after every config plugin has run, so
 * the values plugins write into Info.plist are checked where they land rather than where they are
 * asked for.
 */
const introspect = () => {
  const root = path.resolve(__dirname, '..');
  return JSON.parse(
    execFileSync(
      path.join(root, 'node_modules/.bin/expo'),
      ['config', '--type', 'introspect', '--json'],
      {
        cwd: root,
        encoding: 'utf8',
      },
    ),
  );
};

let resolved: any;

beforeAll(() => {
  resolved = introspect();
});

describe('the resolved Expo config', () => {
  it('locks the app to portrait', () => {
    // Given the config after every plugin has run
    const config = resolved;

    // When its orientation is read
    const orientation = config.orientation;

    // Then it is portrait, the only layout the screens are designed for
    expect(orientation).toBe('portrait');
  });

  it('follows the system appearance, because the design has a light and a dark one', () => {
    // Given the config after every plugin has run
    const config = resolved;

    // When its interface style is read
    const style = config.userInterfaceStyle;

    // Then it is automatic, so the tokens switch with the system
    expect(style).toBe('automatic');
  });

  it('names the same app on iOS and Android', () => {
    // Given the config after every plugin has run
    const config = resolved;

    // When its identifiers are read
    const identifiers = [config.ios.bundleIdentifier, config.android.package];

    // Then both platforms are one app
    expect(identifiers).toEqual(['com.skrymer.macropilot', 'com.skrymer.macropilot']);
  });

  it('says on iOS why the camera is asked for, to scan a barcode', () => {
    // Given the config after every plugin has run
    const config = resolved;

    // When the camera's purpose string is read
    const purpose = config.ios.infoPlist.NSCameraUsageDescription;

    // Then it names the barcode scan
    expect(purpose).toBe('MacroPilot uses the camera to scan a product’s barcode.');
  });

  it('asks for the camera and never the microphone', () => {
    // Given the config after every plugin has run
    const config = resolved;

    // When what each platform asks for is read
    const asked = [
      config.ios.infoPlist.NSMicrophoneUsageDescription,
      config.android.permissions.includes('android.permission.RECORD_AUDIO'),
      config.android.permissions.includes('android.permission.CAMERA'),
    ];

    // Then iOS has no microphone string, and Android asks for the camera alone
    expect(asked).toEqual([undefined, false, true]);
  });
});

describe('the development build', () => {
  let development: any;

  beforeAll(() => {
    // The config EAS resolves for the development profile, which sets the variant
    const root = path.resolve(__dirname, '..');
    development = JSON.parse(
      execFileSync(
        path.join(root, 'node_modules/.bin/expo'),
        ['config', '--type', 'introspect', '--json'],
        { cwd: root, encoding: 'utf8', env: { ...process.env, APP_VARIANT: 'development' } },
      ),
    );
  });

  it('is its own app, so it installs beside a preview build', () => {
    // Given the config EAS resolves for the development profile
    const config = development;

    // When its identifiers are read
    const identifiers = [config.ios.bundleIdentifier, config.android.package];

    // Then both differ from the release's, since a phone holds one app per identity
    expect(identifiers).toEqual(['com.skrymer.macropilot.dev', 'com.skrymer.macropilot.dev']);
  });

  it('is named apart from the preview build on the Home Screen', () => {
    // Given the config EAS resolves for the development profile
    const config = development;

    // When its name is read
    const name = config.name;

    // Then it says it is the development build, short enough not to be cut off under its icon
    expect(name).toBe('MacroPilot Dev');
  });

  it('is the variant EAS builds for the development profile, and for no other', () => {
    // Given the build profiles EAS reads
    const { build } = JSON.parse(readFileSync(path.resolve(__dirname, '..', 'eas.json'), 'utf8'));

    // When each profile's variant is read
    const variants = ['development', 'preview', 'production'].map(
      (profile) => build[profile].env?.APP_VARIANT,
    );

    // Then only the development build is set apart; preview and production are the release's app
    expect(variants).toEqual(['development', undefined, undefined]);
  });
});
