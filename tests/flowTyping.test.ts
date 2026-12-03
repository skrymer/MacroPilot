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

const command = (step: unknown) =>
  typeof step === 'string' ? step : Object.keys(step as object)[0];

/**
 * The one flow that types with no tap on purpose: its typing is the check that the weight form's field
 * took focus as the form opened (its own comment says so), and a tap would make that check pass
 * whether or not it did.
 */
const TYPES_INTO_FOCUS = new Set(['log-weight.yaml: step 5']);

/** A tap on a field: not on a food's row or tile, whose *Log …* label opens a page instead. */
const tapsField = (step: unknown) => {
  if (command(step) !== 'tapOn') return false;
  const target = (step as { tapOn: unknown }).tapOn;
  return typeof target !== 'string' || !target.startsWith('Log ');
};

/**
 * Each `inputText` that does not stand right after a tap on its field (or an `eraseText` that does): agent-device
 * types into whatever has focus, and only a selector polls until its target is there, so text typed
 * as a page opens is lost (frequent-foods.yaml dropped it once in a suite of 25, #285).
 */
const typedBlind = (file: string) => {
  const list = steps(file);
  return list.flatMap((step, i) => {
    if (command(step) !== 'inputText') return [];
    const tapped =
      tapsField(list[i - 1]) || (command(list[i - 1]) === 'eraseText' && tapsField(list[i - 2]));
    const where = `${file}: step ${i + 1}`;
    return tapped || TYPES_INTO_FOCUS.has(where) ? [] : [where];
  });
};

describe('the flows', () => {
  it('tap the field they type into, so the text waits for the field to be there and focused', () => {
    // Given every flow and shared step
    const files = flows();

    // When each inputText's step before it is read
    const blind = files.flatMap(typedBlind);

    // Then each follows a tap on its field
    expect(blind).toEqual([]);
  });
});
