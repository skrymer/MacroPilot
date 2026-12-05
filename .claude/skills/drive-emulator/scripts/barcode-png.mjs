#!/usr/bin/env node
// Draws an EAN-13 for the emulator's camera (drive-emulator, *Start*; ADR 0017).
//   barcode-png.mjs <12 digits> <out.png>   prints the 13 digits, the check digit added
//
// The camera's preview shows only the left half of the frame, so the image is 640×480 with the bars
// centred in its left half, two pixels a module: a camera booted with it decodes headless.
import { writeFileSync } from 'node:fs';

import { PNG } from 'pngjs';

const [digits, out] = process.argv.slice(2);
if (!/^\d{12}$/.test(digits ?? '') || !out) {
  console.error('usage: barcode-png.mjs <12 digits> <out.png>');
  process.exit(2);
}

// GS1's check digit: weights 1 and 3 from the left.
const sum = [...digits].reduce((total, d, at) => total + Number(d) * (at % 2 ? 3 : 1), 0);
const code = digits + ((10 - (sum % 10)) % 10);

const L = [
  '0001101',
  '0011001',
  '0010011',
  '0111101',
  '0100011',
  '0110001',
  '0101111',
  '0111011',
  '0110111',
  '0001011',
];
const R = L.map((bits) => [...bits].map((b) => (b === '1' ? '0' : '1')).join(''));
const G = R.map((bits) => [...bits].reverse().join(''));
// The first digit is carried by which of the left six use L and which G.
const PARITY = [
  'LLLLLL',
  'LLGLGG',
  'LLGGLG',
  'LLGGGL',
  'LGLLGG',
  'LGGLLG',
  'LGGGLL',
  'LGLGLG',
  'LGLGGL',
  'LGGLGL',
];
const parity = PARITY[Number(code[0])];
const left = [...code.slice(1, 7)].map((d, at) => (parity[at] === 'L' ? L : G)[Number(d)]).join('');
const right = [...code.slice(7)].map((d) => R[Number(d)]).join('');
const modules = `101${left}01010${right}101`;

const [width, height, module, barHeight] = [640, 480, 2, 160];
const png = new PNG({ width, height });
png.data.fill(255);
const x0 = (width / 2 - modules.length * module) / 2;
const y0 = (height - barHeight) / 2;
for (let m = 0; m < modules.length; m++) {
  if (modules[m] !== '1') continue;
  for (let y = y0; y < y0 + barHeight; y++) {
    for (let x = x0 + m * module; x < x0 + (m + 1) * module; x++) {
      const at = (y * width + x) * 4;
      png.data[at] = png.data[at + 1] = png.data[at + 2] = 0;
    }
  }
}
writeFileSync(out, PNG.sync.write(png));
console.log(code);
