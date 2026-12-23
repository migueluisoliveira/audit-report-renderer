import type { Brand, Logo } from './brand.ts';
import { CHANGES, type Comparison, type Kind } from './compare.ts';
import { drawable, width, wrap, type Style } from './text.ts';
import { AREAS, type Answer, type Area, type Audit, type Finding } from './types.ts';

/** Sizes in points. The page is a 16:9 slide, 13⅓ × 7½ inches. */
export const PAGE = { width: 960, height: 540 };
export const LINE = 1.3;
const LEFT = 60, RIGHT = 900, TOP = 118, BOTTOM = 488, MARK = 112;

export type Item =
  | { kind: 'text'; x: number; y: number; w: number; h: number; lines: string[]; size: number; bold: boolean; color: string }
  | { kind: 'box'; x: number; y: number; w: number; h: number; color: string }
  | { kind: 'picture'; x: number; y: number; w: number; h: number; file: Buffer };
export type Page = Item[];

const INK = '1F2328', GREY = '59636E', PALE = 'F3F4F6';
const NAME: Record<Area, string> = { contact: 'Contact', privacy: 'Privacy', phone: 'On a phone', accessibility: 'Accessibility', search: 'Search engines' };
/** The word says it, the colour only helps. */
const SAYS: Record<Answer, { word: string; color: string }> = { problem: { word: 'Problem', color: 'B42318' }, 'not checked': { word: 'Not checked', color: '8A4B00' }, ok: { word: 'OK', color: '1B6E3C' } };
const CHANGED: Record<Kind, { word: string; color: string }> = { new: { word: 'New', color: 'B42318' }, 'still there': { word: 'Still there', color: 'B42318' }, 'can\'t compare': { word: 'Can\'t compare', color: '8A4B00' }, fixed: { word: 'Fixed', color: '1B6E3C' } };

const day = (at: string) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

class Book {
  pages: Page[] = [];
  y = TOP;
  heading = '';
  main: string;
  second: string;
  constructor(brand?: Brand) { this.main = brand?.main ?? INK; this.second = brand?.second ?? INK; }
  get page() { return this.pages.at(-1)!; }

  box(x: number, y: number, w: number, h: number, color: string) { this.page.push({ kind: 'box', x, y, w, h, color }); }

  /** Lines that were measured. Text that's wider than its place is a mistake in this file, so it stops. */
  put(x: number, y: number, w: number, lines: string[], style: Style, color: string): number {
    const h = lines.length * style.size * LINE;
    for (const l of lines) if (width(l, style) > w + 0.01) throw new Error(`too wide: ${l}`);
    if (y + h > PAGE.height) throw new Error(`too low: ${lines[0]}`);
    this.page.push({ kind: 'text', x, y, w, h, lines, size: style.size, bold: !!style.bold, color });
    return y + h;
  }

  /** A new page under the same heading, or under a new one. */
  turn(heading = this.heading) {
    const again = heading === this.heading;
    this.heading = heading;
    this.pages.push([]);
    this.box(0, 0, PAGE.width, 8, this.main);
    this.put(LEFT, 44, RIGHT - LEFT, [again ? `${heading}, continued` : heading], { size: 28, bold: true }, this.main);
    this.y = TOP;
  }

  room(h: number) { return this.y + h <= BOTTOM; }

  /** Goes on with the text on the next page when this one is full. `again` is drawn at the top of each part. */
  flow(x: number, s: string, style: Style, color: string, again = () => {}) {
    let lines = wrap(s, style, RIGHT - x);
    const high = style.size * LINE;
    while (lines.length) {
      const fit = Math.floor((BOTTOM - this.y + 0.01) / high);
      if (fit < 1) { this.turn(); again(); continue; }
      this.y = this.put(x, this.y, RIGHT - x, lines.slice(0, fit), style, color);
      lines = lines.slice(fit);
    }
  }

  /** One line of the report: a word in colour, a sentence, and what it was seen on. */
  entry(mark: { word: string; color: string }, text: string, small: string[]) {
    const x = LEFT + MARK, big = { size: 15 }, little = { size: 11 };
    const h = (s: string, st: Style) => wrap(s, st, RIGHT - x).length * st.size * LINE;
    const high = h(text, big) + small.reduce((n, s) => n + h(s, little) + 2, 0);
    // Kept together when a page can hold it. Otherwise it starts here and goes on.
    if (!this.room(high) && high <= BOTTOM - TOP) this.turn();
    const label = () => { this.put(LEFT, this.y + 2, MARK - 8, [mark.word], { size: 13, bold: true }, mark.color); };
    if (!this.room(big.size * LINE)) this.turn();
    label();
    this.flow(x, text, big, INK, label);
    for (const s of small) { this.y += 2; this.flow(x, s, little, GREY, label); }
    this.y += 12;
  }
}

function numbers(book: Book, tiles: { n: number; word: string; color: string }[], y: number) {
  const gap = 20, w = (RIGHT - LEFT - gap * (tiles.length - 1)) / tiles.length;
  tiles.forEach((t, i) => {
    const x = LEFT + i * (w + gap);
    book.box(x, y, w, 116, PALE);
    book.box(x, y, 6, 116, t.color);
    book.put(x + 26, y + 14, w - 40, [String(t.n)], { size: 44, bold: true }, t.color);
    book.put(x + 26, y + 78, w - 40, [t.word], { size: 15 }, INK);
  });
}

const count = (a: Audit, x: Answer) => a.findings.filter(f => f.answer === x).length;

/** At the top right of the first page, in a place of 200 × 60 points, never stretched. */
function picture({ file, width: w, height: h }: Logo): Item {
  const scale = Math.min(200 / w, 60 / h);
  return { kind: 'picture', x: RIGHT - w * scale, y: 30, w: w * scale, h: h * scale, file };
}

function sender(book: Book, brand: Brand) {
  book.y += 16;
  book.flow(LEFT, brand.name, { size: 14, bold: true }, book.main);
  book.flow(LEFT, brand.contact, { size: 14 }, GREY);
}

function first(book: Book, a: Audit) {
  book.turn('Website audit');
  book.flow(LEFT, a.finalUrl ?? a.url, { size: 18, bold: true }, book.second);
  if (a.finalUrl !== null && a.finalUrl !== a.url) book.flow(LEFT, `Opened as ${a.url}`, { size: 12 }, GREY);
  book.flow(LEFT, `Looked at on ${day(a.at)}`, { size: 14 }, GREY);
  book.y += 20;
  if (!book.room(136)) book.turn();
  numbers(book, [
    { n: count(a, 'problem'), word: count(a, 'problem') === 1 ? 'problem' : 'problems', color: SAYS.problem.color },
    { n: count(a, 'not checked'), word: 'not checked', color: SAYS['not checked'].color },
    { n: count(a, 'ok'), word: 'ok', color: SAYS.ok.color },
  ], book.y);
  book.y += 136;
  if (a.read === 'partly') book.flow(LEFT, `The page was only partly read: ${a.why}. What wasn't found may still be there, so it's "not checked".`, { size: 14 }, SAYS['not checked'].color);
  else book.flow(LEFT, '"Not checked" means that nobody knows yet. It doesn\'t mean that something is wrong, or that it\'s fine.', { size: 14 }, GREY);
}

const entry = (book: Book, f: Finding) => book.entry(SAYS[f.answer], f.text, f.evidence);

/** Nothing was read, so there's nothing to report but that, and what the browser said on the way. */
function unread(book: Book, a: Audit) {
  book.turn('This website couldn\'t be read');
  book.flow(LEFT, a.url, { size: 18, bold: true }, book.second);
  book.flow(LEFT, `Tried on ${day(a.at)}`, { size: 14 }, GREY);
  book.y += 16;
  book.flow(LEFT, `Why: ${a.why}`, { size: 15 }, INK);
  book.y += 16;
  for (const f of a.findings) if (f.answer === 'problem') entry(book, f);
  book.flow(LEFT, `${plural(count(a, 'not checked'), 'thing')} not checked. This report says nothing about whether they're right or wrong.`, { size: 15, bold: true }, SAYS['not checked'].color);
}

function changes(book: Book, c: Comparison) {
  book.turn(`What changed since ${day(c.since)}`);
  numbers(book, CHANGES.map(k => ({ n: c.changes.filter(x => x.kind === k).length, word: CHANGED[k].word.toLowerCase(), color: CHANGED[k].color })), book.y);
  book.y += 136;
  for (const x of c.changes) book.entry(CHANGED[x.kind], x.text, x.why ? [x.why] : []);
  book.flow(LEFT, `${plural(c.okBoth, 'check was', 'checks were')} ok both times.`, { size: 14 }, GREY);
}

function details(book: Book, a: Audit) {
  for (const area of AREAS) {
    const found = a.findings.filter(f => f.area === area);
    if (!found.length) continue;
    book.turn(NAME[area]);
    for (const f of found) entry(book, f);
  }
}

function footers(book: Book, a: Audit) {
  const style = { size: 10 }, host = new URL(a.finalUrl ?? a.url).host;
  book.pages.forEach((p, i) => {
    const right = `${i + 1} / ${book.pages.length}`, w = width(right, style) + 0.01;
    // The first page has the address in full. A host that's too long for this line is left out whole, not cut.
    const both = `${host}, ${day(a.at)}`, left = width(both, style) <= RIGHT - LEFT - 80 ? both : day(a.at);
    p.push({ kind: 'text', x: LEFT, y: 506, w: RIGHT - LEFT - 80, h: 13, lines: [left], size: 10, bold: false, color: GREY });
    p.push({ kind: 'text', x: RIGHT - w, y: 506, w: w + 20, h: 13, lines: [right], size: 10, bold: false, color: GREY });
  });
}

/** Everything the program writes is decided here. The two writers only draw it. */
export function layout(a: Audit, { comparison, brand }: { comparison?: Comparison; brand?: Brand } = {}): Page[] {
  drawable(a.url, 'the address');
  if (a.finalUrl) drawable(a.finalUrl, 'the final address');
  drawable(a.why, '"why"');
  a.findings.forEach((f, i) => [f.text, ...f.evidence].forEach(s => drawable(s, `finding ${i + 1} (${f.id})`)));
  comparison?.changes.forEach(c => drawable(c.text, 'the older audit'));
  const book = new Book(brand);
  (a.read === 'no' ? unread : first)(book, a);
  if (a.read === 'no' && comparison) book.flow(LEFT, `So it can't be compared with the audit of ${day(comparison.since)}.`, { size: 14 }, GREY);
  if (brand) sender(book, brand);
  if (brand?.logo) book.pages[0]!.push(picture(brand.logo));
  if (a.read !== 'no') {
    if (comparison) changes(book, comparison);
    details(book, a);
  }
  footers(book, a);
  return book.pages;
}
