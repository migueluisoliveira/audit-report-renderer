import assert from 'node:assert/strict';
import { test } from 'node:test';
import JSZip from 'jszip';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { compare } from '../src/compare.ts';
import { layout, PAGE } from '../src/layout.ts';
import { pdf } from '../src/pdf.ts';
import { pptx } from '../src/pptx.ts';
import { example, tight, unread, words } from './help.ts';

const XML: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'' };
const plain = (s: string) => s.replace(/&(amp|lt|gt|quot|apos);/g, (_, n: string) => XML[n]!);

async function inPdf(file: Buffer) {
  const doc = await getDocument({ data: new Uint8Array(file), verbosity: 0 }).promise, pages: string[] = [], sizes: number[][] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const p = await doc.getPage(n);
    pages.push((await p.getTextContent()).items.map(i => 'str' in i ? i.str : '').join(''));
    sizes.push(p.view.slice(2));
  }
  return { pages, sizes, title: ((await doc.getMetadata()).info as { Title: string }).Title, language: ((await doc.getMetadata()).info as { Language: string }).Language };
}

async function inPptx(file: Buffer) {
  const zip = await JSZip.loadAsync(file), names = Object.keys(zip.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => parseInt(a.slice(16)) - parseInt(b.slice(16)));
  const slides = await Promise.all(names.map(n => zip.file(n)!.async('string')));
  return { slides, pages: slides.map(s => plain([...s.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map(m => m[1]).join(''))), core: await zip.file('docProps/core.xml')!.async('string') };
}

for (const [name, audit, comparison] of [['bakery', example('bakery')], ['too-long', example('too-long')], ['unread', unread()], ['compared', example('bakery'), compare(example('bakery-before'), example('bakery'))]] as const)
  test(`the PDF and the PPTX say the same on every page, and it's what the layout says: ${name}`, async () => {
    const pages = layout(audit, { comparison }), [a, b] = [await inPdf(await pdf(pages, 'x')), await inPptx(await pptx(pages, 'x'))];
    const want = pages.map(p => tight(words([p])));
    assert.deepEqual(a.pages.map(tight), want);
    assert.deepEqual(b.pages.map(tight), want);
    assert.ok(a.sizes.every(([w, h]) => w === PAGE.width && h === PAGE.height));
  });

test('PowerPoint is told where everything is, and may neither wrap nor shrink it', async () => {
  const pages = layout(example('too-long')), { slides } = await inPptx(await pptx(pages, 'x'));
  slides.forEach((s, n) => {
    const lines = [...s.matchAll(/<a:p>(.*?)<\/a:p>/g)].map(m => plain([...m[1]!.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map(t => t[1]).join(''))).filter(Boolean);
    assert.deepEqual(lines, pages[n]!.flatMap(i => i.kind === 'text' ? i.lines : []), 'lines end where the layout says');
    // A paragraph's settings may only stand at its start. pptxgenjs's soft breaks put them in the middle.
    assert.equal(s.match(/<a:pPr\b/g)?.length, s.match(/<a:p><a:pPr\b/g)?.length);
    assert.doesNotMatch(s, /<a:br\b/);
    const places = [...s.matchAll(/<a:off x="(\d+)" y="(\d+)"\/><a:ext cx="(\d+)" cy="(\d+)"\/>/g)].map(m => m.slice(1, 5).map(v => Number(v) / 12700)).slice(-pages[n]!.length);
    pages[n]!.forEach((i, k) => [i.x, i.y, i.w, i.h].forEach((v, d) => assert.ok(Math.abs(v - places[k]![d]!) < 0.01, `slide ${n + 1}, item ${k}`)));
    assert.equal(s.match(/<a:bodyPr[^>]*wrap="none"/g)?.length, pages[n]!.filter(i => i.kind === 'text').length);
    assert.doesNotMatch(s, /normAutofit|spAutoFit/);
    // Some viewers round the line spacing.
    for (const [, v] of s.matchAll(/<a:spcPts val="(\d+)"/g)) assert.equal(Number(v) % 100, 0);
  });
});

test('nothing from the audited page becomes a link, and signs like & and < stay what they are', async () => {
  const pages = layout(example('bakery')), title = 'Bread & <cakes>', deck = await inPptx(await pptx(pages, title)), doc = await pdf(pages, title);
  assert.ok(deck.pages.some(p => p.includes('<meta name="robots" content="noindex">')));
  for (const s of deck.slides) assert.doesNotMatch(s, /hlinkClick/);
  assert.doesNotMatch(doc.toString('latin1'), /\/URI/);
  assert.match(deck.core, /<dc:title>Bread &amp; &lt;cakes&gt;<\/dc:title>/);
  const said = await inPdf(doc);
  assert.deepEqual([said.title, said.language], [title, 'en']);
  assert.match(doc.toString('latin1'), /\/DisplayDocTitle true/);
});
