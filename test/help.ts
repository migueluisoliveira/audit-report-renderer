import { readFileSync } from 'node:fs';
import { check } from '../src/check.ts';
import type { Page } from '../src/layout.ts';
import type { Audit, Finding } from '../src/types.ts';

export const raw = (name: string): any => JSON.parse(readFileSync(new URL(`../examples/${name}.json`, import.meta.url), 'utf8'));
export const example = (name: string): Audit => check(raw(name));

/** The bakery's audit with some fields changed. */
export const but = (change: Record<string, unknown>, name = 'bakery'): any => ({ ...raw(name), ...change });
export const finding = (more: Partial<Finding> = {}): Finding => ({ id: 'phone', area: 'contact', answer: 'problem', text: 'No phone number was found', evidence: [], ...more });
export const withFindings = (...findings: Finding[]): Audit => check(but({ findings }));
export const unread = (why = 'the server didn\'t answer'): Audit =>
  check(but({ read: 'no', why, finalUrl: null, findings: raw('bakery').findings.filter((f: Finding, i: number, all: Finding[]) => all.findIndex(o => o.id === f.id) === i).map((f: Finding) => ({ ...f, answer: 'not checked', text: why, evidence: [] })) }));

/** Without spaces, because a long word is broken where the line ends. */
export const tight = (s: string) => s.replace(/\s+/g, '');
export const words = (pages: Page[]) => pages.flat().flatMap(i => i.kind === 'text' ? i.lines : []).join('\n') + '\n';
