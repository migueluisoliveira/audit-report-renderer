import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fields, words } from './check.ts';
import { drawable } from './text.ts';
import { Refused } from './types.ts';

export interface Logo { file: Buffer; width: number; height: number }
export interface Brand { name: string; contact: string; main: string; second: string; logo?: Logo }

/** WCAG 2: how strongly a colour stands out from white, 1 to 21. Text needs 4.5. */
export function contrast(hex: string): number {
  const [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4) as [number, number, number];
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}

function color(v: unknown, name: string): string {
  const hex = words(v, `the brand's "${name}"`).match(/^#([0-9a-f]{6})$/i)?.[1]?.toUpperCase();
  if (!hex) throw new Refused(`the brand's "${name}" isn't a colour like #1A5276`);
  if (contrast(hex) < 4.5) throw new Refused(`the brand's "${name}" is too weak to read on white: contrast ${(Math.floor(contrast(hex) * 10) / 10).toFixed(1)}, and text needs 4.5`);
  return hex;
}

function logo(path: string): Logo {
  let file: Buffer;
  try { file = readFileSync(path); } catch (e) { throw new Refused(`the logo can't be read: ${(e as Error).message}`); }
  if (file.length < 33 || file.toString('latin1', 0, 8) !== '\x89PNG\r\n\x1a\n' || file.toString('latin1', 12, 16) !== 'IHDR') throw new Refused(`the logo isn't a PNG file: ${path}`);
  return { file, width: file.readUInt32BE(16), height: file.readUInt32BE(20) };
}

/** The logo's place is relative to the brand file. */
export function brand(v: unknown, path: string): Brand {
  const b = fields(v, 'the brand', ['name', 'contact', 'main', 'second'], ['logo']);
  const made: Brand = { name: words(b.name, 'the brand\'s "name"'), contact: words(b.contact, 'the brand\'s "contact"'), main: color(b.main, 'main'), second: color(b.second, 'second') };
  drawable(made.name, 'the brand\'s "name"');
  drawable(made.contact, 'the brand\'s "contact"');
  return b.logo === undefined ? made : { ...made, logo: logo(resolve(dirname(path), words(b.logo, 'the brand\'s "logo"'))) };
}
