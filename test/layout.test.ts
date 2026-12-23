import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { test } from 'node:test';
import { layout, PAGE, type Page } from '../src/layout.ts';
import { brand } from '../src/brand.ts';
import { compare } from '../src/compare.ts';
import { width, wrap } from '../src/text.ts';
import { check } from '../src/check.ts';
import type { Audit } from '../src/types.ts';
import { but, example, finding, raw, tight, unread, withFindings, words } from './help.ts';

const mine = brand(raw('brand'), new URL('../examples/brand.json', import.meta.url).pathname);
type Extra = Parameters<typeof layout>[1];
const all = (): [string, Audit, Extra?][] => [['bakery', example('bakery')], ['too-long', example('too-long')], ['unread', unread()],
  ['compared', example('bakery'), { comparison: compare(example('bakery-before'), example('bakery')), brand: mine }], ['unread-compared', unread(), { comparison: compare(example('bakery-before'), unread()), brand: mine }]];
const texts = (p: Page) => p.filter(i => i.kind === 'text');

test('every finding and every piece of evidence is in the report, however many and however long', () => {
  for (const [name, a, extra] of all()) {
    let rest = tight(layout(a, extra).filter(p => !/^What changed/.test(texts(p)[0]!.lines[0]!)).flatMap(p => texts(p).filter(t => t.x > 100 && t.y < 500)).flatMap(t => t.lines).join(''));
    for (const f of a.read === 'no' ? [] : a.findings) for (const s of [f.text, ...f.evidence]) {
      const at = rest.indexOf(tight(s));
      assert.notEqual(at, -1, `${name}: ${s.slice(0, 80)}`);
      rest = rest.slice(at + tight(s).length);
    }
  }
});

test('nothing leaves its page or lies on other text', () => {
  for (const [name, a, extra] of all()) layout(a, extra).forEach((p, n) => {
    const t = texts(p);
    for (const i of t) {
      assert.ok(i.x >= 0 && i.y >= 0 && i.x + i.w <= PAGE.width && i.y + i.h <= PAGE.height, `${name} page ${n + 1}: ${i.lines[0]}`);
      for (const l of i.lines) assert.ok(width(l, i) <= i.w + 0.01, `${name}: wider than its place: ${l}`);
      for (const o of t) if (o !== i) assert.ok(o.x >= i.x + i.w || i.x >= o.x + o.w || o.y >= i.y + i.h - 0.01 || i.y >= o.y + o.h - 0.01, `${name} page ${n + 1}: "${i.lines[0]}" and "${o.lines[0]}"`);
    }
  });
});

test('a page that goes on says so, and repeats the word in front', () => {
  const pages = layout(withFindings(finding({ text: 'bread '.repeat(900).trim() }))).slice(1);
  assert.ok(pages.length > 1);
  for (const p of pages.slice(1)) assert.deepEqual(texts(p).slice(0, 2).map(t => t.lines[0]), ['Contact, continued', 'Problem']);
});

test('a finding that fits on one page isn\'t torn apart', () => {
  const some = Array.from({ length: 12 }, (_, i) => finding({ id: `n${i}`, text: `Finding ${i}`, evidence: [`first ${i}`, `second ${i}`, `third ${i}`] }));
  for (const p of layout(withFindings(...some)).slice(1)) {
    const on = words([p]);
    for (let i = 0; i < 12; i++) assert.equal(on.includes(`Finding ${i}\n`), on.includes(`third ${i}\n`), `finding ${i}`);
  }
});

test('the word in front is never left alone at the foot of a page', () => {
  for (let n = 1; n < 40; n++) for (const p of layout(withFindings(finding({ id: 'first', evidence: Array(n).fill('one line') }), finding({ text: 'bread '.repeat(900).trim() }))))
    for (const t of texts(p)) if (t.lines[0] === 'Problem') assert.ok(texts(p).some(o => o.x > t.x && o.y === t.y - 2), `${n} lines before it`);
});

test('a very long address leaves room for the three counts', () => {
  for (let n = 100; n < 2500; n += 100) for (const p of layout(check(but({ url: `https://bakery.example/${'x'.repeat(n)}` }))))
    for (const i of p) assert.ok(i.y + i.h <= PAGE.height, `${n} characters`);
});

test('bold is measured as bold', () => assert.ok(width('Not checked', { size: 13, bold: true }) > width('Not checked', { size: 13 }) + 1));

test('what wasn\'t checked is counted on the first page and named later', () => {
  const pages = layout(example('bakery'));
  assert.match(words(pages.slice(0, 1)), /6\nproblems\n5\nnot checked\n7\nok\n/);
  assert.equal(pages.slice(1).flatMap(texts).filter(t => t.lines[0] === 'Not checked').length, 5);
});

// The original printed "no critical violation found" for an audit that had checked nothing.
test('a site that couldn\'t be read gets one page that says so, and nothing that sounds like a result', () => {
  const pages = layout(unread('the server didn\'t answer'));
  assert.equal(pages.length, 1);
  assert.match(words(pages), /couldn't be read[\s\S]*Why: the server didn't answer[\s\S]*17 things not checked/);
  assert.doesNotMatch(words(pages), /\bOK\b|\bproblems?\b/i);
});
test('a certificate the browser refused is shown, though the page wasn\'t read', () => {
  const bad = finding({ id: 'https', area: 'privacy', text: 'The browser doesn\'t accept the site\'s certificate', evidence: ['ERR_CERT_DATE_INVALID'] });
  assert.match(words(layout(check({ ...unread(), findings: [bad, finding({ answer: 'not checked', text: 'bad certificate' })] }))), /Problem\nThe browser doesn't accept[\s\S]*ERR_CERT_DATE_INVALID[\s\S]*1 thing not checked/);
});
test('a page that was partly read says so and why on the first page', () => {
  assert.match(words(layout(example('too-long')).slice(0, 1)).replace(/\n/g, ' '), /only partly read: the page kept loading for more than 30 s/);
  assert.doesNotMatch(words(layout(example('bakery'))), /partly read/);
});
test('where the browser ended up is shown together with where it started', () => {
  assert.match(words(layout(example('too-long')).slice(0, 1)), /https:\/\/www\.bakery\.example\/start\nOpened as https:\/\/bakery\.example\//);
});
test('the date is the audit\'s, in UTC, not today\'s', () => {
  assert.match(words(layout(check(but({ at: '2026-01-01T00:30:00.000Z' })))), /Looked at on 1 January 2026/);
});

// The original printed "Łódź → ✓" as other characters.
test('letters the font has are kept, and one it doesn\'t have stops the program', () => {
  assert.match(words(layout(withFindings(finding({ evidence: ['Łódź → 5 €, Ζωή, хлеб'] })))), /Łódź → 5 €, Ζωή, хлеб/);
  for (const [bad, code] of [['🥐', '1F950'], ['面包', '9762'], ['לחם', '05DC'], ['\ud800', 'D800']] as const)
    assert.throws(() => layout(withFindings(finding({ evidence: [`now ${bad}`] }))), { message: new RegExp(`finding 1 \\(phone\\).*U\\+${code}`) });
  assert.throws(() => layout(withFindings(finding({ text: '\ud800' }))), /half a character/);
  assert.throws(() => layout(check(but({ url: 'https://bakery.example/🥐' }))), /the address has a character/);
  assert.throws(() => layout(check(but({ finalUrl: 'https://bakery.example/🥐' }))), /the final address has a character/);
  assert.throws(() => layout(unread('it said 🥐')), /"why" has a character/);
  const older = check(but({ at: '2026-11-03T09:12:00.000Z', findings: [finding({ text: 'No 🥐 was found' })] }));
  assert.throws(() => layout(example('bakery'), { comparison: compare(older, example('bakery')) }), /the older audit has a character/);
});

test('words are kept whole, and only one longer than a line is broken', () => {
  assert.deepEqual(wrap('bread and cakes', { size: 10 }, width('bread and', { size: 10 })), ['bread and', 'cakes']);
  const long = wrap(`see ${'x'.repeat(50)} there`, { size: 10 }, 100);
  assert.equal(long.join('').replace(/ /g, ''), `see${'x'.repeat(50)}there`);
  assert.equal(long[0], 'see');
});
test('a host too long for the last line is left out there, not cut', () => {
  const host = `${'very-long-name.'.repeat(14)}example`, p = layout(check(but({ url: `https://${host}/`, finalUrl: `https://${host}/` })));
  assert.ok(texts(p[1]!).some(t => t.y > 500 && t.lines[0] === '15 December 2026'));
});

/** Text and places, not bytes. After a wanted change: UPDATE=1 npm test, then look at the difference. */
test('the saved layouts haven\'t changed', () => {
  for (const [name, a, extra] of all()) {
    const file = new URL(`saved/${name}.txt`, import.meta.url);
    const now = layout(a, extra).map((p, i) => `page ${i + 1}\n${p.map(t => `${[t.x, t.y, t.w, t.h].map(n => n.toFixed(1)).join(' ')} ${t.kind === 'picture' ? 'picture' : t.color} ${t.kind === 'text' ? `${t.size}${t.bold ? ' bold' : ''} ${t.lines.join(' / ')}` : t.kind}`).join('\n')}\n`).join('\n');
    if (process.env.UPDATE) writeFileSync(file, now);
    assert.ok(existsSync(file) && readFileSync(file, 'utf8') === now, `${name} is different`);
  }
});
