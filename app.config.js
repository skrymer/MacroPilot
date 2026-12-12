/**
 * `app.json` holds the config; this only sets the development build apart.
 *
 * A phone keeps one app per bundle identifier, so a development build under the release's identity
 * replaces a preview build, the release code with its JavaScript bundled in, which runs without Metro.
 * `eas.json`'s development profile sets `APP_VARIANT=development`, which gives that build its own
 * identity and a name that tells the two apart under their icons, so they install side by side.
 *
 * Nothing local sets it: the Android emulator's build stays `com.skrymer.macropilot`, the package the
 * flows and the emulator scripts drive.
 */
module.exports = ({ config }) => {
  if (process.env.APP_VARIANT !== 'development') return config;
  const id = `${config.ios.bundleIdentifier}.dev`;
  return {
    ...config,
    name: 'MacroPilot Dev',
    ios: { ...config.ios, bundleIdentifier: id },
    android: { ...config.android, package: id },
  };
};
