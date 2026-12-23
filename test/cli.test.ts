import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { but } from './help.ts';

const HOME = new URL('..', import.meta.url).pathname, dir = mkdtempSync(join(tmpdir(), 'audit-report-'));
const run = (...args: string[]) => { const r = spawnSync(process.execPath, ['src/cli.ts', ...args], { cwd: HOME, encoding: 'utf8' }); return { code: r.status, out: r.stdout, err: r.stderr }; };
const file = (name: string, text: string) => { writeFileSync(join(dir, name), text); return join(dir, name); };

test('both kinds of file are written, with everything at once', () => {
  for (const [end, magic] of [['pdf', '%PDF'], ['pptx', 'PK']] as const) {
    const out = join(dir, `all.${end}`);
    assert.deepEqual(run('examples/bakery.json', '--out', out, '--before', 'examples/bakery-before.json', '--brand', 'examples/brand.json'), { code: 0, out: `${out}: 8 pages\n`, err: '' });
    assert.ok(readFileSync(out, 'latin1').startsWith(magic));
  }
});
test('a refused audit gives code 2, names the file and the field, and writes nothing', () => {
  const { at: _, ...rest } = but({}), bad = file('bad.json', JSON.stringify(rest)), out = join(dir, 'bad.pdf');
  assert.deepEqual(run(bad, '--out', out), { code: 2, out: '', err: `${bad}: the audit: "at" is missing\n` });
  assert.ok(!existsSync(out));
});
test('a file that isn\'t there, isn\'t JSON, or an ending nobody knows gives code 2 and no program paths', () => {
  for (const [args, says] of [
    [['nothing.json', '--out', join(dir, 'a.pdf')], /nothing\.json can't be read/], [[file('text.json', 'hello'), '--out', join(dir, 'a.pdf')], /isn't JSON/],
    [['examples/bakery.json', '--out', join(dir, 'a.docx')], /\.pdf or \.pptx/], [['examples/bakery.json'], /--out/], [['examples/bakery.json', 'examples/too-long.json', '--out', join(dir, 'a.pdf')], /one audit/], [['--score', 'examples/bakery.json'], /--score/],
    [['examples/bakery.json', '--out', join(dir, 'no', 'folder.pdf')], /ENOENT/],
  ] as const) {
    const r = run(...args);
    assert.equal(r.code, 2, args.join(' '));
    assert.match(r.err, says);
    assert.doesNotMatch(r.err, /\bat .*\.ts:\d+/);
  }
  assert.ok(!existsSync(join(dir, 'a.pdf')) && !existsSync(join(dir, 'a.docx')));
});
test('--help explains it', () => assert.match(run('--help').out, /--before/));
