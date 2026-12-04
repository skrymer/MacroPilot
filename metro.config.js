const path = require('node:path');

const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);

// Expo Router builds its route table with `require.context` over `app/`, and the
// regex it uses excludes only `+api`, `+html` and `+middleware` — a co-located
// `*.test.tsx` is swept in as though it were a route. The bundle then follows
// `@testing-library/react-native` into `require('console')`, a Node builtin
// Metro cannot resolve, and the iOS bundle fails while every test still passes.
//
// Blocking the test files from the bundler keeps co-location, which is the
// convention the `component-testing-best-practices` skill sets. Jest resolves
// its own modules and never consults this list.
//
// The agents' worktrees under `.claude/worktrees` are whole checkouts, each with its
// own `node_modules`, and Metro watches every folder it does not block. Three of
// them made Metro need more file watchers than the machine allows, and it would
// not start (ENOSPC, 5 December 2026). Anchored to this folder, so a Metro run from
// inside such a worktree still watches its own checkout.
const worktrees = path.join(__dirname, '.claude', 'worktrees') + path.sep;
config.resolver.blockList = [
  /\/app\/.*\.test\.tsx?$/,
  new RegExp(`^${worktrees.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}`),
];

module.exports = withNativeWind(config, { input: './global.css' });
