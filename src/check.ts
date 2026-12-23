import { ANSWERS, AREAS, READ, Refused, type Audit, type Finding } from './types.ts';

/** Text from a stranger's page: no control or invisible characters, and one space between words. */
export const clean = (s: string) => s.replace(/\p{Cf}/gu, '').replace(/[\p{Cc}\s]+/gu, ' ').trim();

/** An object with exactly these fields. A field nobody prints would otherwise be dropped without a word. */
export function fields(v: unknown, where: string, names: readonly string[], optional: readonly string[] = []): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Refused(`${where} isn't an object`);
  for (const n of names) if (!Object.hasOwn(v, n)) throw new Refused(`${where}: "${n}" is missing`);
  for (const n of Object.keys(v)) if (!names.includes(n) && !optional.includes(n)) throw new Refused(`${where}: "${clean(n)}" isn't a known field`);
  return v as Record<string, unknown>;
}

export function words(v: unknown, where: string): string {
  if (typeof v !== 'string') throw new Refused(`${where} isn't text`);
  const s = clean(v);
  if (!s) throw new Refused(`${where} is empty`);
  return s;
}

function oneOf<T extends string>(v: unknown, where: string, list: readonly T[]): T {
  if (!list.includes(v as T)) throw new Refused(`${where} is ${JSON.stringify(v)}, and must be one of: ${list.join(', ')}`);
  return v as T;
}

function address(v: unknown, where: string): string {
  const s = words(v, where);
  if (!/^https?:$/.test(URL.parse(s)?.protocol ?? '')) throw new Refused(`${where} isn't a web address: ${s}`);
  return s;
}

function moment(v: unknown, where: string): string {
  const s = words(v, where), d = new Date(s);
  // The round trip refuses 31 February, which Date would turn into 3 March.
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(s) || Number.isNaN(d.getTime()) || d.toISOString() !== s) throw new Refused(`${where} isn't a date like 2026-12-15T10:40:00.000Z: ${s}`);
  return s;
}

function finding(v: unknown, i: number): Finding {
  const where = `finding ${i + 1}`, f = fields(v, where, ['id', 'area', 'answer', 'text', 'evidence']);
  if (!Array.isArray(f.evidence)) throw new Refused(`${where}: "evidence" isn't a list`);
  return {
    id: words(f.id, `${where}: "id"`),
    area: oneOf(f.area, `${where}: "area"`, AREAS),
    answer: oneOf(f.answer, `${where}: "answer"`, ANSWERS),
    text: words(f.text, `${where}: "text"`),
    evidence: f.evidence.map((e, n) => words(e, `${where}: evidence ${n + 1}`)),
  };
}

/** The audit, or a refusal that names the field. Nothing is filled in. */
export function check(v: unknown): Audit {
  const a = fields(v, 'the audit', ['format', 'url', 'finalUrl', 'at', 'read', 'why', 'findings']);
  if (a.format !== 1) throw new Refused(`"format" is ${JSON.stringify(a.format)}, and this program reads format 1`);
  if (!Array.isArray(a.findings) || !a.findings.length) throw new Refused('"findings" isn\'t a list with something in it');
  if (typeof a.why !== 'string') throw new Refused('"why" isn\'t text');
  const audit: Audit = {
    format: 1, url: address(a.url, '"url"'), finalUrl: a.finalUrl === null ? null : address(a.finalUrl, '"finalUrl"'),
    at: moment(a.at, '"at"'), read: oneOf(a.read, '"read"', READ), why: clean(a.why), findings: a.findings.map(finding),
  };
  contradictions(audit);
  return audit;
}

function contradictions({ read, why, finalUrl, findings }: Audit) {
  if ((read === 'yes') !== (why === '')) throw new Refused(read === 'yes' ? `the page was read, but "why" says: ${why}` : `"read" is "${read}", but "why" is empty`);
  if ((read === 'no') !== (finalUrl === null)) throw new Refused(read === 'no' ? 'the page wasn\'t read, but there\'s a "finalUrl"' : 'the page was read, but "finalUrl" is null');
  const seen = new Map<string, Finding>();
  for (const f of findings) {
    if (read === 'no' && f.answer === 'ok') throw new Refused(`the page wasn't read, but "${f.id}" is ok`);
    if (seen.has(`${f.id} ${f.text}`)) throw new Refused(`"${f.id}" is there twice: ${f.text}`);
    seen.set(`${f.id} ${f.text}`, f);
    if (f.answer === 'ok' && findings.some(o => o.id === f.id && o.answer === 'problem')) throw new Refused(`"${f.id}" is ok and a problem at the same time`);
  }
}
