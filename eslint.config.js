// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier/flat');
const givenWhenThen = require('./eslint-rules/given-when-then');
const perceivableOnly = require('./eslint-rules/perceivable-only');
const awaitedRender = require('./eslint-rules/awaited-render');
const seenNbsp = require('./eslint-rules/seen-nbsp');
const cappedText = require('./eslint-rules/capped-text');
const noWatch = require('./eslint-rules/no-watch');
const noFontScalingOff = require('./eslint-rules/no-font-scaling-off');
const pressableRole = require('./eslint-rules/pressable-role');
const fontScaleInAHelper = require('./eslint-rules/font-scale-in-a-helper');
const touchTarget = require('./eslint-rules/touch-target');
const noCoercedNumber = require('./eslint-rules/no-coerced-number');
const ownTheRounding = require('./eslint-rules/own-the-rounding');
const noDarkVariant = require('./eslint-rules/no-dark-variant');
const noDashPlaceholder = require('./eslint-rules/no-dash-placeholder');
const noBarePressable = require('./eslint-rules/no-bare-pressable');
const pressPastTheSwipe = require('./eslint-rules/press-past-the-swipe');
const tokensOnly = require('./eslint-rules/tokens-only');
const keyedByRoute = require('./eslint-rules/keyed-by-route');
const formPage = require('./eslint-rules/form-page');

/**
 * The domain core is framework-free, and this rule is what enforces it — see
 * docs/adr/0002. Removing it to unblock something is reversing that decision,
 * and should be argued as such.
 */
const FRAMEWORK_FREE_DOMAIN = {
  files: ['src/domain/**/*.ts', 'src/domain/**/*.tsx'],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            group: [
              'react',
              'react/**',
              'react-native',
              'react-native/**',
              'react-native-*',
              'react-hook-form',
              '@hookform/**',
              'expo',
              'expo-*',
              '@expo/**',
              'nativewind',
            ],
            message:
              'src/domain/ is pure TypeScript (ADR 0002). The domain core computes; the UI presents.',
          },
          {
            group: [
              '@/storage/**',
              '**/storage/**',
              '@/lifecycle/**',
              '**/lifecycle/**',
              '@/device/**',
              '**/device/**',
            ],
            message:
              'src/domain/ does not depend on an adapter or a port (ADR 0002). Dependencies point inwards: they import the domain, never the reverse.',
          },
        ],
      },
    ],
  },
};

/**
 * Every test reads given / when / then. A convention nothing checks is a
 * convention that survives exactly as long as the person who remembers it, and
 * this one is worth more than that: the sections are where a test that quietly
 * grew a second action becomes visible.
 */
const GIVEN_WHEN_THEN = {
  files: ['**/*.test.ts', '**/*.test.tsx'],
  plugins: { local: { rules: { 'given-when-then': givenWhenThen } } },
  rules: { 'local/given-when-then': 'error' },
};

/**
 * A screen or component test asserts what the user perceives, through text,
 * roles and accessibility, as React Native's testing guide recommends. The rule
 * stops a test reaching for props, styles, snapshots or test IDs; the
 * `component-testing-best-practices` skill says what to write instead.
 */
const PERCEIVABLE_ONLY = {
  files: ['app/**/*.test.tsx', 'src/**/*.test.tsx'],
  plugins: {
    testing: {
      rules: {
        'perceivable-only': perceivableOnly,
        'awaited-render': awaitedRender,
        'seen-nbsp': seenNbsp,
      },
    },
  },
  rules: {
    'testing/perceivable-only': 'error',
    'testing/awaited-render': 'error',
    'testing/seen-nbsp': 'error',
  },
};

/** Every rule in a local plugin, switched on as an error under the plugin's prefix. */
const allErrors = (prefix, plugin) =>
  Object.fromEntries(Object.keys(plugin.rules).map((rule) => [`${prefix}/${rule}`, 'error']));

/** The code a screen is built from: every rule below reaches it. */
const SOURCE = {
  files: ['app/**/*.{ts,tsx}', 'src/**/*.{ts,tsx}'],
};

/**
 * The design system, made mechanical. Each rule is a guardrail DESIGN.md states in prose;
 * the `platform-conventions` skill maps every one to its reason and to what to
 * write instead.
 */
const designPlugin = {
  rules: {
    'tokens-only': tokensOnly,
    'no-dark-variant': noDarkVariant,
    'no-dash-placeholder': noDashPlaceholder,
    'no-bare-pressable': noBarePressable,
    'press-past-the-swipe': pressPastTheSwipe,
  },
};

const DESIGN = {
  ...SOURCE,
  plugins: { design: designPlugin },
  rules: allErrors('design', designPlugin),
};

/**
 * The accessibility floor: every target at its platform's own, every control named for what it
 * is, every piece of text free to grow.
 */
const a11yPlugin = {
  rules: {
    'touch-target': touchTarget,
    'pressable-role': pressableRole,
    'no-font-scaling-off': noFontScalingOff,
    'capped-text': cappedText,
    'font-scale-in-a-helper': fontScaleInAHelper,
  },
};

const A11Y = {
  ...SOURCE,
  plugins: { a11y: a11yPlugin },
  rules: allErrors('a11y', a11yPlugin),
};

/** How a form may not be written (ADR 0009). */
const formsPlugin = {
  rules: {
    'form-page': formPage,
    'keyed-by-route': keyedByRoute,
    'no-coerced-number': noCoercedNumber,
    'no-watch': noWatch,
  },
};

const FORMS = {
  ...SOURCE,
  plugins: { forms: formsPlugin },
  rules: allErrors('forms', formsPlugin),
};

/**
 * A figure is rounded and formatted in `src/components/figures.ts`, where a field and the note beside
 * it cannot round it two ways (#374). The screens and the components are held to it; the domain rounds
 * for its own sums, and a test works its expected values out.
 */
const figuresPlugin = { rules: { 'own-the-rounding': ownTheRounding } };

const FIGURES = {
  files: ['app/**/*.{ts,tsx}', 'src/components/**/*.{ts,tsx}'],
  ignores: ['src/components/figures.ts', '**/*.test.{ts,tsx}'],
  plugins: { figures: figuresPlugin },
  rules: allErrors('figures', figuresPlugin),
};

/**
 * The components, where a `Pressable` carries the platform's press and the target for every screen;
 * and the design page and the prototypes, whose controls are specimens of a component to be.
 */
const PRESSABLE_HOMES = {
  files: ['src/components/**/*.tsx', 'app/design.tsx', 'app/prototype/**/*.tsx'],
  rules: { 'design/no-bare-pressable': 'off' },
};

/** The components that wrap an uncapped text component, so they can cap it. */
const CAPPED_TEXT_HOMES = {
  files: ['src/components/Text.tsx', 'src/components/Link.tsx', 'src/components/Input.tsx'],
  rules: { 'a11y/capped-text': 'off' },
};

/**
 * The clock is injected, never reached for (ADR 0001): a day decided by
 * the wall clock can only be tested by waiting for midnight. `Date.now()`, `new Date()` with
 * no argument, a bare `Date()` and `performance.now()` are the ways to read it. The one
 * module that adapts the real clock is where this gets switched off, by name.
 */
const CLOCK_MESSAGE =
  'The clock is injected, never reached for (ADR 0001). Take a clock as a parameter.';

const INJECTED_CLOCK = {
  ...SOURCE,
  rules: {
    'no-restricted-properties': [
      'error',
      { object: 'Date', property: 'now', message: CLOCK_MESSAGE },
      { object: 'performance', property: 'now', message: CLOCK_MESSAGE },
    ],
    'no-restricted-syntax': [
      'error',
      { selector: "NewExpression[callee.name='Date'][arguments.length=0]", message: CLOCK_MESSAGE },
      { selector: "CallExpression[callee.name='Date']", message: CLOCK_MESSAGE },
    ],
  },
};

/** The one module that adapts the real clock, named so the exemption cannot spread. */
const SYSTEM_CLOCK = {
  files: ['src/lifecycle/SystemClock.ts'],
  rules: {
    'no-restricted-properties': [
      'error',
      { object: 'performance', property: 'now', message: CLOCK_MESSAGE },
    ],
  },
};

/**
 * A form is made by `useTrimForm`, which judges each field once left and then as typed, by its schema,
 * and brings the first fault into view (DESIGN.md, *Forms*; ADR 0009). A form made by `useForm` itself
 * gets none of that, and nothing a test can see says so. A later `no-restricted-imports` entry replaces
 * an earlier one's list for the files both reach, so each entry below carries it in its own list.
 */
const NO_BARE_FORM = {
  name: 'react-hook-form',
  importNames: ['useForm'],
  message:
    'A form is made by useTrimForm (src/components/useTrimForm.ts), which sets how it is judged and shows its first fault (DESIGN.md, Forms).',
};

/**
 * An absence is never a modal. An unlogged day, a food with no figure, a
 * refused permission: each is a state the screen states in place, quietly
 * (DESIGN.md). `Alert` is the API that makes the other choice. A form not made by the hook is refused
 * here too.
 */
const APP_IMPORTS = {
  files: ['app/**/*.{ts,tsx}'],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        paths: [
          {
            name: 'react-native',
            importNames: ['Alert'],
            message:
              'An absence is never a modal (DESIGN.md). State it on the screen, in place, in the words for that state.',
          },
          NO_BARE_FORM,
        ],
      },
    ],
  },
};

/**
 * The same refusal of `useForm` beyond `app/`. The domain refuses all of react-hook-form in its own
 * list (ADR 0002), and a field's own test hosts it in a form of its own, which is not one of the app's.
 */
const FORMS_BY_THE_HOOK = {
  files: ['src/**/*.{ts,tsx}'],
  ignores: ['src/domain/**', 'src/components/useTrimForm.ts', 'src/components/FormField.test.tsx'],
  rules: {
    'no-restricted-imports': ['error', { paths: [NO_BARE_FORM] }],
  },
};

/**
 * Above the adapter, screen tests use the in-memory fake of the store's port, and only the adapter's
 * own test touches SQL (ADR 0008). On #548 an issue's sentence asked for screen tests "through the real
 * store", and four were built over better-sqlite3 before check-adrs refused them. This entry replaces
 * APP_IMPORTS' list for the tests it reaches, so it carries that list too.
 */
const SQL_STAYS_IN_STORAGE = {
  group: [
    '@/storage/BetterSqliteDatabase',
    '**/storage/BetterSqliteDatabase',
    '@/storage/Sqlite*',
    '**/storage/Sqlite*',
    '@/storage/schema',
    '**/storage/schema',
  ],
  message:
    'A screen test uses the in-memory fake of the store (ADR 0008). Only the adapter’s own test, under src/storage/, touches SQL.',
};

const SCREEN_TESTS_OVER_FAKES = {
  files: ['app/**/*.test.tsx'],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        paths: APP_IMPORTS.rules['no-restricted-imports'][1].paths,
        patterns: [SQL_STAYS_IN_STORAGE],
      },
    ],
  },
};

/**
 * A no-break space keeps a figure with its unit, and typed as the character it looks like any space:
 * a rewrite of the line lost one unseen. In strings, templates and JSX text too, so it is written
 * `\u00a0`, where it can be seen.
 */
const VISIBLE_WHITESPACE = {
  files: ['**/*.{js,cjs,mjs,jsx,ts,tsx}'],
  rules: {
    'no-irregular-whitespace': [
      'error',
      { skipStrings: false, skipTemplates: false, skipJSXText: false, skipRegExps: false },
    ],
  },
};

module.exports = defineConfig([
  expoConfig,
  VISIBLE_WHITESPACE,
  FRAMEWORK_FREE_DOMAIN,
  GIVEN_WHEN_THEN,
  PERCEIVABLE_ONLY,
  DESIGN,
  A11Y,
  PRESSABLE_HOMES,
  CAPPED_TEXT_HOMES,
  FORMS,
  FIGURES,
  INJECTED_CLOCK,
  SYSTEM_CLOCK,
  APP_IMPORTS,
  FORMS_BY_THE_HOOK,
  SCREEN_TESTS_OVER_FAKES,
  prettierConfig,
  {
    // A stopped Stryker run leaves its sandbox, a copy of the repo that does not resolve as the repo does.
    ignores: ['dist/*', '.expo/*', '.stryker-tmp/*'],
  },
]);
