#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { brand } from './brand.ts';
import { check } from './check.ts';
import { compare } from './compare.ts';
import { layout } from './layout.ts';
import { pdf } from './pdf.ts';
import { pptx } from './pptx.ts';
import { Refused } from './types.ts';

const HELP = `audit-report <audit.json> --out <report.pdf or report.pptx> [--before <older.json>] [--brand <brand.json>]

The audit is what site-audit --json prints. Exit code: 0 the report was written, 2 it wasn't.`;

function read<T>(path: string, make: (v: unknown) => T): T {
  let text: string, v: unknown;
  try { text = readFileSync(path, 'utf8'); } catch (e) { throw new Refused(`${path} can't be read: ${(e as Error).message}`); }
  try { v = JSON.parse(text); } catch { throw new Refused(`${path} isn't JSON`); }
  try { return make(v); } catch (e) { throw e instanceof Refused ? new Refused(`${path}: ${e.message}`) : e; }
}

async function main(args: string[]) {
  const { values: o, positionals } = parseArgs({ args, allowPositionals: true, options: { out: { type: 'string' }, before: { type: 'string' }, brand: { type: 'string' }, help: { type: 'boolean' } } });
  if (o.help) return console.log(HELP);
  const write = o.out?.match(/\.(pdf|pptx)$/i)?.[1]?.toLowerCase();
  if (positionals.length !== 1 || !write) throw new Refused(`one audit and --out with .pdf or .pptx are needed\n\n${HELP}`);
  const audit = read(positionals[0]!, check);
  const pages = layout(audit, {
    comparison: o.before === undefined ? undefined : compare(read(o.before, check), audit),
    brand: o.brand === undefined ? undefined : read(o.brand, v => brand(v, o.brand!)),
  });
  const title = `Website audit, ${new URL(audit.finalUrl ?? audit.url).host}`;
  writeFileSync(o.out!, await (write === 'pdf' ? pdf : pptx)(pages, title));
  console.log(`${o.out}: ${pages.length} ${pages.length === 1 ? 'page' : 'pages'}`);
}

try { await main(process.argv.slice(2)); } catch (e) {
  console.error((e as Error).message);
  process.exitCode = 2;
}
