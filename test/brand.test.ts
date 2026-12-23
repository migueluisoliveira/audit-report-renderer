import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { brand, contrast } from '../src/brand.ts';
import { layout } from '../src/layout.ts';
import { pdf } from '../src/pdf.ts';
import { pptx } from '../src/pptx.ts';
import { example, raw, unread, words } from './help.ts';

const FILE = new URL('../examples/brand.json', import.meta.url).pathname;
const made = (change: object = {}) => brand({ ...raw('brand'), ...change }, FILE);
const pictures = (b: ReturnType<typeof made>) => layout(example('bakery'), { brand: b }).map(p => p.filter(i => i.kind === 'picture'));

test('without a brand there\'s no name on the report, and nobody else\'s either', () => {
  assert.doesNotMatch(words(layout(example('bakery'))), /studio/i);
  assert.match(words(layout(example('bakery'), { brand: made() }).slice(0, 1)), /Invented Studio\nhello@studio\.example/);
  assert.match(words(layout(unread(), { brand: made() })), /Invented Studio/);
});
test('contrast is counted as WCAG does', () => {
  assert.equal(contrast('000000'), 21);
  assert.equal(contrast('FFFFFF'), 1);
  assert.ok(contrast('767676') >= 4.5 && contrast('777777') < 4.5);
});
test('a colour that\'s too weak to read is refused, and never rounded up', () => {
  assert.throws(() => made({ main: '#F2C14E' }), /"main" is too weak.*needs 4\.5/);
  assert.throws(() => made({ second: '#777777' }), /"second" is too weak to read on white: contrast 4\.4/);
  assert.throws(() => made({ main: 'blue' }), /"main" isn't a colour/);
});
test('the two colours are used', () => {
  const used = new Set(layout(example('bakery'), { brand: made() })[0]!.flatMap(i => 'color' in i ? [i.color] : []));
  assert.ok(used.has('1B4965') && used.has('9A3B26'));
});
test('a missing or unknown field is refused, and so is a letter the font doesn\'t have', () => {
  const { contact: _, ...rest } = raw('brand');
  assert.throws(() => brand(rest, FILE), /"contact" is missing/);
  assert.throws(() => made({ colour: '#000000' }), /"colour" isn't a known field/);
  assert.throws(() => made({ name: 'Studio 🥐' }), /brand's "name" has a character/);
  assert.throws(() => made({ contact: '面包' }), /brand's "contact" has a character/);
});
test('the logo is on the first page only, inside its place and not stretched', () => {
  const [first, ...others] = pictures(made());
  const { w, h, x } = first![0]!;
  assert.equal(first!.length, 1);
  assert.ok(others.every(p => !p.length));
  assert.ok(w <= 200 && h <= 60 && x + w === 900 && Math.abs(w / h - 400 / 120) < 0.001);
  assert.equal(pictures(made({ logo: undefined }))[0]!.length, 0);
});
const file = (bytes: Buffer) => { const f = join(mkdtempSync(join(tmpdir(), 'logo-')), 'logo.png'); writeFileSync(f, bytes); return f; };
const head = readFileSync(new URL('../examples/logo.png', import.meta.url)).subarray(0, 33);
test('a tall logo and a very wide one stay in their place too', () => {
  for (const [w, h] of [[100, 400], [3000, 90]] as const) {
    const tall = Buffer.from(head);
    tall.writeUInt32BE(w, 16); tall.writeUInt32BE(h, 20);
    const p = pictures(made({ logo: file(tall) }))[0]![0]!;
    assert.ok(p.w <= 200 && p.h <= 60 && Math.abs(p.w / p.h - w / h) < 0.001);
  }
});
test('a logo that isn\'t there or isn\'t a PNG is refused', () => {
  assert.throws(() => made({ logo: 'nothing.png' }), /logo can't be read/);
  assert.throws(() => made({ logo: 'brand.json' }), /isn't a PNG/);
  for (const n of [12, 18, 23]) assert.throws(() => made({ logo: file(head.subarray(0, n)) }), /isn't a PNG/);
  assert.throws(() => made({ logo: file(Buffer.concat([head.subarray(0, 12), Buffer.alloc(40)])) }), /isn't a PNG/);
});
test('the logo is in both files', async () => {
  const pages = layout(example('bakery'), { brand: made() });
  assert.match((await pdf(pages, 'x')).toString('latin1'), /\/Subtype \/Image/);
  assert.match((await pptx(pages, 'x')).toString('latin1'), /ppt\/media\/image[^/]*\.png/);
});
