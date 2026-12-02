import { lint } from './lint';

const SCREEN = 'app/day.tsx';

describe('a11y/font-scale-in-a-helper', () => {
  it('reports the text scale capped with Math in a component', () => {
    // Given a component that sizes something from the text scale itself
    const source = `const w = 144 * Math.min(fontScale, 2);`;

    // When it is linted
    const reported = lint(source, 'src/components/Tile.tsx');

    // Then the rule reports it, for a pure helper with its own test
    expect(reported).toContain('a11y/font-scale-in-a-helper');
  });

  it('reports the text scale read off the window in arithmetic', () => {
    // Given a component that multiplies the window's text scale
    const source = `const w = useWindowDimensions().fontScale * 144;`;

    // When it is linted
    const reported = lint(source, 'src/components/Tile.tsx');

    // Then the rule reports it
    expect(reported).toContain('a11y/font-scale-in-a-helper');
  });

  it('accepts the text scale handed to a helper, as a component should', () => {
    // Given a component that passes the text scale to a pure helper
    const source = `const { fontScale } = useWindowDimensions(); const w = tileWidth(fontScale);`;

    // When it is linted
    const reported = lint(source, 'src/components/Tile.tsx');

    // Then nothing is reported
    expect(reported).not.toContain('a11y/font-scale-in-a-helper');
  });

  it('accepts arithmetic on the text scale in a pure helper, where its test lives', () => {
    // Given the helper itself
    const source = `export const tileWidth = (fontScale: number) => 144 * Math.min(fontScale, 2);`;

    // When it is linted as a .ts file
    const reported = lint(source, 'src/components/tileWidth.ts');

    // Then nothing is reported
    expect(reported).not.toContain('a11y/font-scale-in-a-helper');
  });
});

describe('a11y/touch-target', () => {
  it.each([
    ['no size at all', `const c = <Pressable accessibilityRole="button" />;`],
    ['only a height floor', `const c = <Pressable className="min-h-target" />;`],
    ['a size from the numeric scale', `const c = <Pressable className="h-11 w-11" />;`],
    ['no size, animated', `const c = <Animated.Pressable accessibilityRole="button" />;`],
    ['no size, as a Touchable', `const c = <TouchableOpacity accessibilityRole="button" />;`],
  ])('reports a Pressable with %s', (_, code) => {
    // Given a Pressable that may be smaller than its platform's floor
    const source = code;

    // When it is linted
    const reported = lint(source, SCREEN);

    // Then the touch-target rule reports it
    expect(reported).toContain('a11y/touch-target');
  });

  it.each([
    ['the target floor', `const c = <Pressable className="min-h-target min-w-target px-4" />;`],
    ['a hitSlop', `const c = <Pressable hitSlop={12} />;`],
    [
      "a two-line row's height, never under the floor",
      `const c = <Pressable className="min-h-two-line min-w-target" />;`,
    ],
  ])('accepts a Pressable with %s', (_, code) => {
    // Given a Pressable guaranteed its platform's floor
    const source = code;

    // When it is linted
    const reported = lint(source, SCREEN);

    // Then the touch-target rule is silent
    expect(reported).not.toContain('a11y/touch-target');
  });
});

describe('a11y/pressable-role', () => {
  it.each([
    ['a Pressable', `const c = <Pressable hitSlop={12} />;`],
    ['an Animated.Pressable', `const c = <Animated.Pressable hitSlop={12} />;`],
    ['a TouchableOpacity', `const c = <TouchableOpacity hitSlop={12} />;`],
  ])('reports %s without a role', (_, code) => {
    // Given a control VoiceOver cannot name the kind of
    const source = code;

    // When it is linted
    const reported = lint(source, SCREEN);

    // Then the role rule reports it
    expect(reported).toContain('a11y/pressable-role');
  });

  it.each([
    ['accessibilityRole', `const c = <Pressable accessibilityRole="button" hitSlop={12} />;`],
    ['role', `const c = <Pressable role="button" hitSlop={12} />;`],
  ])('accepts a Pressable that declares its role with %s', (_, code) => {
    // Given a Pressable that says it is a button
    const source = code;

    // When it is linted
    const reported = lint(source, SCREEN);

    // Then the role rule is silent
    expect(reported).not.toContain('a11y/pressable-role');
  });
});

describe('a11y/no-font-scaling-off', () => {
  it('reports text that refuses to scale', () => {
    // Given text with font scaling switched off
    const source = `const c = <Text allowFontScaling={false}>247</Text>;`;

    // When it is linted
    const reported = lint(source, SCREEN);

    // Then the font-scaling rule reports it
    expect(reported).toContain('a11y/no-font-scaling-off');
  });

  it('accepts text that scales', () => {
    // Given text that leaves font scaling alone
    const source = `const c = <Text maxFontSizeMultiplier={1.5}>247</Text>;`;

    // When it is linted
    const reported = lint(source, SCREEN);

    // Then the font-scaling rule is silent
    expect(reported).not.toContain('a11y/no-font-scaling-off');
  });
});

describe('restricted APIs', () => {
  it('reports Alert in a screen', () => {
    // Given a screen that reaches for a modal
    const source = `import { Alert } from 'react-native';`;

    // When it is linted
    const reported = lint(source, SCREEN);

    // Then the import is refused
    expect(reported).toContain('no-restricted-imports');
  });

  it('accepts the rest of react-native in a screen', () => {
    // Given a screen importing ordinary components
    const source = `import { View } from 'react-native';`;

    // When it is linted
    const reported = lint(source, SCREEN);

    // Then the import is allowed
    expect(reported).not.toContain('no-restricted-imports');
  });

  it.each([['app/day.tsx'], ['src/domain/day.ts'], ['src/storage/entryStore.ts']])(
    'reports Date.now() in %s',
    (filePath) => {
      // Given code that reads the wall clock directly
      const source = `const at = Date.now();`;

      // When it is linted
      const reported = lint(source, filePath);

      // Then the call is refused
      expect(reported).toContain('no-restricted-properties');
    },
  );

  it.each([
    ['new Date()', `const at = new Date();`, 'no-restricted-syntax'],
    ['performance.now()', `const at = performance.now();`, 'no-restricted-properties'],
    ['Date() called bare', `const at = Date();`, 'no-restricted-syntax'],
  ])('reports %s, the other ways to read the clock', (_, code, rule) => {
    // Given code that reads the clock without Date.now
    const source = code;

    // When it is linted
    const reported = lint(source, 'src/domain/day.ts');

    // Then the read is refused
    expect(reported).toContain(rule);
  });

  it('accepts a Date built from a known instant', () => {
    // Given a Date constructed from a timestamp the code was given
    const source = `const at = new Date(timestamp);`;

    // When it is linted
    const reported = lint(source, 'src/domain/day.ts');

    // Then it is allowed, because it reads no clock
    expect(reported).not.toContain('no-restricted-syntax');
  });

  it('keeps the domain import boundary alongside the Alert ban', () => {
    // Given domain code importing React Native
    const source = `import { Alert } from 'react-native';`;

    // When it is linted
    const reported = lint(source, 'src/domain/day.ts');

    // Then the framework-free rule still refuses it
    expect(reported).toContain('no-restricted-imports');
  });
});
