import { Refused, type Answer, type Audit, type Finding } from './types.ts';

export const CHANGES = ['new', 'still there', 'can\'t compare', 'fixed'] as const;
export type Kind = (typeof CHANGES)[number];
export interface Change { kind: Kind; text: string; why: string }
export interface Comparison { since: string; changes: Change[]; okBoth: number }

/** axe-core's findings all have the id "axe". What tells them apart is the rule, in brackets at the end. */
const ruleOf = (f: Finding) => f.id === 'axe' && !f.text.startsWith('axe-core ') ? f.text.match(/\(([a-z0-9-]+)\)(: a person has to look)?$/)?.[1] : undefined;

/** Two results for one thing: a problem weighs more than "not checked", and that more than ok. */
const worst = (found: Finding[]) => found.find(f => f.answer === 'problem') ?? found.find(f => f.answer === 'not checked') ?? found[0];

interface State { answer: Answer; text: string }
const NOTHING: State = { answer: 'not checked', text: '' };

function state(a: Audit, id: string, rule: string | undefined): State {
  const own = a.findings.filter(f => f.id === id), found = worst(own.filter(f => ruleOf(f) === rule));
  if (found || !rule) return found ?? NOTHING;
  // axe-core names only the rules that were broken or unsure. A rule it doesn't name is fine only if it ran, on the whole page.
  return a.read === 'yes' && own.length && !own.some(f => !ruleOf(f) && f.answer === 'not checked') ? { answer: 'ok', text: '' } : NOTHING;
}

const SAID: Record<Answer, string> = { problem: 'a problem', 'not checked': 'not checked', ok: 'ok' };

function judge(before: State, now: State): Change | undefined {
  const text = now.text || before.text;
  if (before.answer === 'not checked' || now.answer === 'not checked') return { kind: 'can\'t compare', text, why: `Then: ${SAID[before.answer]}. Now: ${SAID[now.answer]}.` };
  if (now.answer === 'problem') return { kind: before.answer === 'ok' ? 'new' : 'still there', text, why: '' };
  return before.answer === 'problem' ? { kind: 'fixed', text: before.text, why: '' } : undefined;
}

const page = (s: string) => { const u = new URL(s); return u.host.replace(/^www\./, '') + u.pathname + u.search; };

export function compare(before: Audit, now: Audit): Comparison {
  if (page(before.url) !== page(now.url)) throw new Refused(`the older audit is of another page: ${before.url}, not ${now.url}`);
  if (before.at >= now.at) throw new Refused(`the audit given with --before isn't older: ${before.at}, and the other is from ${now.at}`);
  const keys = new Map<string, [id: string, rule: string | undefined]>();
  for (const f of [...now.findings, ...before.findings]) keys.set(`${f.id} ${ruleOf(f) ?? ''}`, [f.id, ruleOf(f)]);
  // "No accessibility mistakes" is about all rules together, so it isn't a thing of its own next to them.
  const list = [...keys.values()].filter(([id, rule], _, all) => rule || !all.some(([o, r]) => o === id && r));
  const changes = list.map(([id, rule]) => judge(state(before, id, rule), state(now, id, rule)));
  const real = changes.filter(c => c !== undefined);
  return { since: before.at, okBoth: changes.length - real.length, changes: CHANGES.flatMap(k => real.filter(c => c.kind === k)) };
}
