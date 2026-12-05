import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const yaml = require('js-yaml') as { loadAll: (text: string) => unknown[] };

const E2E = path.join(__dirname, '..', 'e2e');

/** A flow's steps: the document after its `appId` header. */
const steps = (text: string): unknown[] => yaml.loadAll(text).find(Array.isArray) ?? [];

/** A scan's taps: once one is made, Add food asks Open Food Facts, which may fill what is typed after. */
const SCAN = new Set(['Scan barcode', 'Scan again']);

/** Each `inputText` step that comes after a scan in the flow, by its step number. */
const typedAfterScan = (text: string) => {
  let scanned = false;
  return steps(text).flatMap((step, index) => {
    if (typeof step !== 'object' || step === null) return [];
    const [name, target] = Object.entries(step)[0] ?? [];
    if (name === 'tapOn' && typeof target === 'string' && SCAN.has(target)) scanned = true;
    return scanned && name === 'inputText' ? [`step ${index + 1}`] : [];
  });
};

describe('flows and the live lookup', () => {
  it('refuses typing after a scan, where Open Food Facts may fill the form as the flow types', () => {
    // Given the shape already-in-your-foods.yaml had on #325: a scan, then typing into Add food
    const raced = `appId: com.skrymer.macropilot
---
- openLink: 'macropilot://add-food'
- tapOn: 'Scan barcode'
- tapOn: 'Name'
- inputText: 'Skyr'
`;

    // When it is read
    const found = typedAfterScan(raced);

    // Then its typing is named: on #325 the lookup filled the form while it typed, and it failed
    expect(found).toEqual(['step 4']);
  });

  it('finds no flow that types after a scan', () => {
    // Given every flow
    const files = readdirSync(E2E).filter((name) => name.endsWith('.yaml'));

    // When each is read
    const typing = files.flatMap((file) =>
      typedAfterScan(readFileSync(path.join(E2E, file), 'utf8')).map((at) => `${file}: ${at}`),
    );

    // Then none types after a scan: the data a scanned screen stands on comes by the seed link
    expect(typing).toEqual([]);
  });
});
