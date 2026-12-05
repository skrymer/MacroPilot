import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { PNG } from 'pngjs';

const SCRIPT = path.join(__dirname, 'barcode-png.mjs');

/** Draws the barcode for `digits` into a fresh file; gives what the script printed and the image. */
const draw = (digits: string) => {
  const file = path.join(mkdtempSync(path.join(tmpdir(), 'barcode-')), 'code.png');
  const run = spawnSync('node', [SCRIPT, digits, file], { encoding: 'utf8' });
  return { run, file };
};

/** The bars along the middle row, between `from` and `to`: 1 for black, 0 for white, a pixel each. */
const row = (png: PNG, from: number, to: number) =>
  Array.from({ length: to - from }, (_, x) =>
    (png.data[(240 * png.width + from + x) * 4] ?? 255) < 128 ? 1 : 0,
  );

describe('barcode-png.mjs', () => {
  it('completes an EAN-13 with its check digit', () => {
    // Given the twelve digits on a pot of Skyr

    // When its barcode is drawn
    const { run } = draw('571195306888');

    // Then the code is completed with 1, worked by hand from GS1's rule:
    // 5·1 + 7·3 + 1·1 + 1·3 + 9·1 + 5·3 + 3·1 + 0·3 + 6·1 + 8·3 + 8·1 + 8·3 = 119, and 10 − 9 = 1
    expect(run.status).toBe(0);
    expect(run.stdout.trim()).toBe('5711953068881');
  });

  it('draws it 640 by 480, in the left half, two pixels a module, as the emulator’s camera reads it', () => {
    // Given nothing

    // When the barcode on a pot of Skyr is drawn
    const { file } = draw('571195306888');
    const png = PNG.sync.read(readFileSync(file));

    // Then the image is 640×480, its right half white, and the start guard's 1 0 1 two pixels each
    // where the bars begin: (320 − 95 modules × 2 px) / 2 = 65 px in
    expect([png.width, png.height]).toEqual([640, 480]);
    expect(row(png, 320, 640).every((bit) => bit === 0)).toBe(true);
    expect(row(png, 63, 71)).toEqual([0, 0, 1, 1, 0, 0, 1, 1]);
  });
});
