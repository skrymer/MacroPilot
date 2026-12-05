/**
 * The palette as the CSS variables NativeWind's colours read, shared by `tailwind.config.js` and a
 * page that stands in one appearance whatever the phone's (the scanner page, with NativeWind's `vars`).
 */

/** `#RRGGBB` as the channels `rgb(… / <alpha-value>)` takes, so `bg-ground/50` works. */
const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ');

/** Each colour of `palette` as `--color-<name>`. */
const variables = (palette) =>
  Object.fromEntries(
    Object.entries(palette).map(([name, hex]) => [`--color-${name}`, channels(hex)]),
  );

module.exports = { channels, variables };
