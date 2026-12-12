import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const yaml = require('js-yaml') as { loadAll: (text: string) => unknown[] };

const E2E = path.join(__dirname, '..', 'e2e');

/** Every flow and shared step, by its path under e2e/. */
const flows = () =>
  ['', 'steps'].flatMap((dir) =>
    readdirSync(path.join(E2E, dir))
      .filter((name) => name.endsWith('.yaml'))
      .map((name) => path.join(dir, name)),
  );

/** A flow's steps: the document after its `appId` header. */
const steps = (file: string): unknown[] => {
  const documents = yaml.loadAll(readFileSync(path.join(E2E, file), 'utf8'));
  const body = documents.find(Array.isArray);
  return Array.isArray(body) ? body : [];
};

/** A step's command; none before a flow's first step. */
const command = (step: unknown) =>
  typeof step === 'string'
    ? step
    : typeof step === 'object' && step !== null
      ? Object.keys(step)[0]
      : undefined;

/**
 * The one flow that types with no tap on purpose: its typing is the check that the weight form's field
 * took focus as the form opened (its own comment says so), and a tap would make that check pass
 * whether or not it did.
 */
const TYPES_INTO_FOCUS = new Set(['log-weight.yaml: step 5']);

/**
 * A tap on a field: not on a *Log …* control (a food's row or tile, *Log weight*), which opens a page
 * instead. A tap written as a map is read by its text or id.
 */
const tapsField = (step: unknown) => {
  if (command(step) !== 'tapOn') return false;
  const target = (step as { tapOn: unknown }).tapOn;
  const named =
    typeof target === 'string'
      ? target
      : ((target as { text?: string; id?: string }).text ?? (target as { id?: string }).id ?? '');
  return !named.startsWith('Log ');
};

/**
 * Each `inputText` that does not stand right after a tap on its field (or an `eraseText` that does): agent-device
 * types into whatever has focus, and only a selector polls until its target is there, so text typed
 * as a page opens is lost (frequent-foods.yaml dropped it once in a suite of 25, #285).
 */
/** The commands a `repeat`, a `retry` or an inline `runFlow` holds, if the step is one. */
const commandsOf = (step: unknown): unknown[] | undefined => {
  if (typeof step !== 'object' || step === null) return undefined;
  const body = Object.values(step)[0] as { commands?: unknown } | undefined;
  return Array.isArray(body?.commands) ? body.commands : undefined;
};

const blindIn = (list: unknown[], at: string, nested = false): string[] =>
  list.flatMap((step, i) => {
    const where = nested ? `${at}, command ${i + 1}` : `${at}: step ${i + 1}`;
    const inner = commandsOf(step);
    if (inner) return blindIn(inner, where, true);
    if (command(step) !== 'inputText') return [];
    const tapped =
      tapsField(list[i - 1]) || (command(list[i - 1]) === 'eraseText' && tapsField(list[i - 2]));
    return tapped || TYPES_INTO_FOCUS.has(where) ? [] : [where];
  });

const typedBlind = (file: string) => blindIn(steps(file), file);

/**
 * Each `inputText` that is not in a `retry` right after an `eraseText`: agent-device's test keyboard
 * sometimes gets no acknowledgement for a dispatch (#113, a third time on #327), and a dispatch with
 * no acknowledgement may still have landed. A retry makes the step run again, and the erase makes
 * the field end the same whether or not the first attempt typed.
 */
const unretried = (list: unknown[], at: string, nested = false, retried = false): string[] =>
  list.flatMap((step, i) => {
    const where = nested ? `${at}, command ${i + 1}` : `${at}: step ${i + 1}`;
    const inner = commandsOf(step);
    if (inner) return unretried(inner, where, true, retried || command(step) === 'retry');
    if (command(step) !== 'inputText') return [];
    const erased = retried && command(list[i - 1]) === 'eraseText';
    return erased || TYPES_INTO_FOCUS.has(where) ? [] : [where];
  });

/**
 * Each tap in a retry that names a filled field by its value (digits alone, or an alternation of them)
 * and does not match what the retry types: after an attempt that typed, the field holds the typed
 * value, and a tap on the old one finds nothing (ADR 0011, the exception; #393's flow tapped '100'
 * before typing 150).
 */
const staleValue = (list: unknown[], at: string, nested = false): string[] =>
  list.flatMap((step, i) => {
    const where = nested ? `${at}, command ${i + 1}` : `${at}: step ${i + 1}`;
    const inner = commandsOf(step);
    if (!inner) return [];
    if (command(step) !== 'retry') return staleValue(inner, where, true);
    const typed = inner.find((c) => command(c) === 'inputText') as
      { inputText: string } | undefined;
    return inner.flatMap((c, j) => {
      const target = command(c) === 'tapOn' ? (c as { tapOn: unknown }).tapOn : undefined;
      const value = typeof target === 'string' && /^[\d.,|]+$/.test(target);
      const finds =
        typed !== undefined && new RegExp(`^(${target})$`).test(String(typed.inputText));
      return value && !finds ? [`${where}, command ${j + 1}`] : [];
    });
  });

/**
 * Each `assertVisible` that names the element the `scrollUntilVisible` right before it scrolled to: the
 * scroll already waited for it, so the assertion checks nothing. A card added above pushed three flows'
 * assertions below the fold (#486, #487), and each scroll written onto the asserted line was found only
 * at simplify, round after round.
 */
const scrolledThenAsserted = (list: unknown[], at: string, nested = false): string[] =>
  list.flatMap((step, i) => {
    const where = nested ? `${at}, command ${i + 1}` : `${at}: step ${i + 1}`;
    const inner = commandsOf(step);
    if (inner) return scrolledThenAsserted(inner, where, true);
    if (command(step) !== 'assertVisible' || command(list[i - 1]) !== 'scrollUntilVisible')
      return [];
    const scroll = (list[i - 1] as { scrollUntilVisible: { element?: unknown } })
      .scrollUntilVisible;
    return (step as { assertVisible: unknown }).assertVisible === scroll.element ? [where] : [];
  });

describe('the scroll rule', () => {
  it('names an assertion on the element the scroll before it already waited for', () => {
    // Given a scroll to Weekly reviews then its assertion, and a scroll to Run review now then Seed
    const list = [
      { scrollUntilVisible: { element: 'Weekly reviews', direction: 'DOWN' } },
      { assertVisible: 'Weekly reviews' },
      { scrollUntilVisible: { element: 'Run review now' } },
      { assertVisible: 'Seed' },
    ];

    // When the assertions are checked
    const idle = scrolledThenAsserted(list, 'a flow');

    // Then only the assertion on the scroll's own target is named
    expect(idle).toEqual(['a flow: step 2']);
  });
});

describe('the rule', () => {
  it('counts a tap written as a map by its text, so a Log … button that opens a page is no field', () => {
    // Given typing after a tap, written as a map, on the button that opens the weight form
    const list = [{ tapOn: { text: 'Log weight', rightOf: 'Cancel' } }, { inputText: '82' }];

    // When the typing is checked
    const blind = blindIn(list, 'a flow');

    // Then it is typed blind
    expect(blind).toEqual(['a flow: step 2']);
  });

  it('checks commands nested in a repeat, a retry or an inline runFlow', () => {
    // Given typing after a row's tap inside a repeat
    const list = [
      { repeat: { times: 2, commands: [{ tapOn: 'Log Oats, .*' }, { inputText: '80' }] } },
    ];

    // When the typing is checked
    const blind = blindIn(list, 'a flow');

    // Then it is typed blind, named by where it is nested
    expect(blind).toEqual(['a flow: step 1, command 2']);
  });

  it('names typing that opens a flow, with no step before it, rather than failing on it', () => {
    // Given a flow whose first step types
    const list = [{ inputText: '80' }];

    // When the typing is checked
    const blind = blindIn(list, 'a flow');

    // Then it is typed blind
    expect(blind).toEqual(['a flow: step 1']);
  });
});

describe('the retry rule', () => {
  it('names typing that is not in a retry which erases the field first', () => {
    // Given typing after a tap with no retry, and typing in a retry that does not erase first
    const list = [
      { tapOn: 'Name' },
      { inputText: 'Skyr' },
      { retry: { maxRetries: 2, commands: [{ tapOn: 'Name' }, { inputText: 'Skyr' }] } },
      {
        retry: {
          maxRetries: 2,
          commands: [{ tapOn: 'Name' }, { eraseText: 50 }, { inputText: 'Skyr' }],
        },
      },
    ];

    // When the typing is checked
    const loose = unretried(list, 'a flow');

    // Then the first two are named and the erased one is not
    expect(loose).toEqual(['a flow: step 2', 'a flow: step 3, command 2']);
  });
});

describe('the value rule', () => {
  it('names a retried tap on a filled field by a value the step’s typing does not match', () => {
    // Given a retry tapping 100 then typing 150, one tapping 100|150, and one tapping by label
    const retry = (tapOn: string) => ({
      retry: {
        maxRetries: 2,
        commands: [{ tapOn }, { eraseText: 50 }, { inputText: '150' }],
      },
    });
    const list = [retry('100'), retry('100|150'), retry('Weight \\(g\\)')];

    // When the taps are checked
    const stale = staleValue(list, 'a flow');

    // Then only the bare 100, which a retry after a typed 150 cannot find, is named
    expect(stale).toEqual(['a flow: step 1, command 1']);
  });
});

/** Every `inputText` in a list of steps, nested ones included. */
const typings = (list: unknown[]): number =>
  list.reduce<number>(
    (sum, step) =>
      sum + (commandsOf(step) ? typings(commandsOf(step)!) : command(step) === 'inputText' ? 1 : 0),
    0,
  );

describe('the flows', () => {
  it('are found and read, so the rule below cannot pass on nothing', () => {
    // Given every flow and shared step
    const files = flows();

    // When their typing is counted
    const typed = files.reduce((sum, file) => sum + typings(steps(file)), 0);

    // Then there are flows, and they type: e2e/ holds 25 and their steps, with dozens of fields typed
    expect(files.length).toBeGreaterThan(20);
    expect(typed).toBeGreaterThan(40);
  });

  it('tap the field they type into, so the text waits for the field to be there and focused', () => {
    // Given every flow and shared step
    const files = flows();

    // When each inputText's step before it is read
    const blind = files.flatMap(typedBlind);

    // Then each follows a tap on its field
    expect(blind).toEqual([]);
  });

  it('type inside a retry that erases the field first, so a dispatch with no acknowledgement runs again', () => {
    // Given every flow and shared step
    const files = flows();

    // When each inputText's retry is read
    const loose = files.flatMap((file) => unretried(steps(file), file));

    // Then each is in a retry, after an erase
    expect(loose).toEqual([]);
  });

  it('tap a filled field by what it holds or what is typed, so a retry after a typed value finds it', () => {
    // Given every flow and shared step
    const files = flows();

    // When each retried tap on a value is read
    const stale = files.flatMap((file) => staleValue(steps(file), file));

    // Then each matches what its retry types
    expect(stale).toEqual([]);
  });

  it('assert something other than what the scroll before them waited for, so every assertion checks', () => {
    // Given every flow and shared step
    const files = flows();

    // When each assertion after a scroll is read
    const idle = files.flatMap((file) => scrolledThenAsserted(steps(file), file));

    // Then none names the scroll's own target
    expect(idle).toEqual([]);
  });
});
