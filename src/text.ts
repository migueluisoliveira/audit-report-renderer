import { readFileSync } from 'node:fs';
import * as fontkit from 'fontkit';
import { Refused } from './types.ts';

/** Liberation Sans has the widths of Arial. The PDF carries it, the PPTX names Arial, and both are measured with it. */
export const FONTS = { regular: readFileSync(new URL('../fonts/LiberationSans-Regular.ttf', import.meta.url)), bold: readFileSync(new URL('../fonts/LiberationSans-Bold.ttf', import.meta.url)) };
const open = (file: Buffer) => fontkit.create(file) as fontkit.Font;
const font = { regular: open(FONTS.regular), bold: open(FONTS.bold) };

export interface Style { size: number; bold?: boolean }

/** Without kerning: PowerPoint doesn't apply it, and it only makes lines shorter. */
const memo = new Map<string, number>();
export function width(s: string, { size, bold }: Style): number {
  const f = bold ? font.bold : font.regular;
  let w = 0;
  for (const c of s) {
    const key = `${bold ? 'b' : 'r'}${c}`;
    if (!memo.has(key)) memo.set(key, f.glyphForCodePoint(c.codePointAt(0)!).advanceWidth / f.unitsPerEm);
    w += memo.get(key)!;
  }
  return w * size;
}

/** Hebrew is in the font, but would be drawn in the wrong order. */
const BACKWARDS = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/;

export function drawable(s: string, where: string) {
  for (const c of s) {
    const code = c.codePointAt(0)!;
    // The bold font has the same characters.
    if (font.regular.hasGlyphForCodePoint(code) && !BACKWARDS.test(c)) continue;
    throw new Refused(`${where} has a character this report can't show: ${c.isWellFormed() ? c : 'half a character'} (U+${code.toString(16).toUpperCase().padStart(4, '0')})`);
  }
}

/** Lines that fit. A word longer than a line, such as an address, is broken where the line ends. */
export function wrap(s: string, style: Style, max: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of s.split(' ')) {
    if (line && width(`${line} ${word}`, style) <= max) { line += ` ${word}`; continue; }
    if (line) lines.push(line);
    line = '';
    for (const c of word) {
      if (line && width(line + c, style) > max) { lines.push(line); line = ''; }
      line += c;
    }
  }
  return [...lines, line];
}
