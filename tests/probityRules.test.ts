import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const CONFIG = pathToFileURL(path.join(__dirname, '../probity.config.ts')).href;

/**
 * The prompt the validator is handed for a write, from the config's own rule with a stand-in for the
 * model. Node loads the config, as Jest will not.
 */
const prompt = () =>
  execFileSync(
    'node',
    [
      '--no-warnings',
      '--input-type=module',
      '-e',
      `import config from '${CONFIG}';
       const agent = { reason: async (text) => { console.log(text); return { kind: 'pass' }; } };
       const write = { kind: 'write', path: 'src/a.ts', content: 'export const a = 1;' };
       await config.rules[0].rules[0](write, { agent });`,
    ],
    { encoding: 'utf8' },
  );

describe("probity's rules", () => {
  it('let a test be added before it has failed, and are otherwise the defaults', () => {
    // Given the config's rule

    // When it judges a write
    const told = prompt();

    // Then the validator has the defaults, reworded so that a red step is not refused for being red
    expect(told).toContain('## TDD rules');
    expect(told).not.toContain('A test added to drive new behavior must be observed failing');
    expect(told).toContain('never the write that adds the test');
  });

  it("let a change only the pixels can show be driven by its fault in a command's output", () => {
    // Given the config's rule

    // When it judges a write
    const told = prompt();

    // Then the exception is there, with what it outranks, its evidence and its limits
    expect(told).toContain('### A change only the pixels can show');
    expect(told).toContain('takes precedence over the red and green rules');
    expect(told).toContain("a pixel measurement in a command's output");
    expect(told).not.toContain('description of a screenshot');
    expect(told).toContain('a value, a word, a role, a label, navigation, state or a computation');
    expect(told).toContain('a size, a touch target, what is shown or what can be pressed');
  });

  it('let the space between things be driven so, and inside what is pressed where its target is no smaller', () => {
    // Given the config's rule

    // When it judges a write
    const told = prompt();

    // Then space is among what is drawn, measured like it, and no target is made smaller by it
    expect(told).toContain('the space between things or inside one (a padding, a margin, a gap)');
    expect(told).toContain('For space that is the gap in pixels,');
    expect(told).toContain('The space inside what is pressed is this only where');
    expect(told).toContain('its touch target is measured too, and is made no smaller');
  });

  it('let a control the keyboard covers be driven by its bounds against the keyboard’s frame', () => {
    // Given the config's rule

    // When it judges a write
    const told = prompt();

    // Then the device rule takes the measurement a flow cannot make, and a repair of it is not a
    // change to what can be pressed
    expect(told).toContain('whether the keyboard covers a control');
    expect(told).toContain("the keyboard's frame from `dumpsys window`");
    expect(told).toContain('A flow cannot show it');
    expect(told).toContain('Bringing a covered control out from under the keyboard is this');
  });

  it('let code move into a new file as a refactor, once its source was read and its tests ran green', () => {
    // Given the config's rule

    // When it judges a write
    const told = prompt();

    // Then an extraction is judged by where the code came from, and a flow counts as its test
    expect(told).toContain('### A refactor that moves code');
    expect(told).toContain('read in the session before the write');
    expect(told).toContain('a flow under e2e/ counts as those tests');
  });

  it("let a text's width in its container be driven by its clip, measured before and after", () => {
    // Given the config's rule

    // When it judges a write
    const told = prompt();

    // Then a label clipped or broken onto a line not shown is among what the pixels show, measured
    // whole after the write, and nothing that can be pressed changes with it
    expect(told).toContain("a text's own width or stretch in its container");
    expect(told).toContain('the label clipped or broken onto a line that is not shown');
    expect(told).toContain('and whole once the write has been made');
  });

  it('let a test be made stricter with no record of a decision', () => {
    // Given the config's rule

    // When it judges a write
    const told = prompt();

    // Then a case or an assertion added, or a matcher made exact, needs no decision, and nothing
    // dropped or loosened rides with it
    expect(told).toContain('### A test made stricter');
    expect(told).toContain('a case or an assertion added to an existing test');
    expect(told).toContain('a matcher made exact');
    expect(told).toContain('nothing in the write drops, widens or skips an assertion');
  });
});
