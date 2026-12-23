import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check } from '../src/check.ts';
import { Refused } from '../src/types.ts';
import { but, example, finding, raw, unread } from './help.ts';

const refused = (v: unknown, says: RegExp) => assert.throws(() => check(v), (e: Error) => e instanceof Refused && says.test(e.message) || assert.fail(e.message));
const without = (o: object, name: string) => Object.fromEntries(Object.entries(o).filter(([k]) => k !== name));

test('the examples are good, and an unread page is too', () => {
  for (const name of ['bakery', 'bakery-before']) assert.equal(example(name).findings.length, 18);
  assert.equal(unread().read, 'no');
});

// In the original, a field nobody had filled in became "violates the GDPR", a green tick or a score of 0.
for (const name of ['format', 'url', 'finalUrl', 'at', 'read', 'why', 'findings'])
  test(`an audit without "${name}" is refused, and the field is named`, () => refused(without(raw('bakery'), name), new RegExp(`"${name}" is missing`)));
for (const name of ['id', 'area', 'answer', 'text', 'evidence'])
  test(`a finding without "${name}" is refused, with its number`, () => refused(but({ findings: [finding(), without(finding(), name)] }), new RegExp(`finding 2: "${name}" is missing`)));

test('an audit without findings doesn\'t become a report without problems', () => refused(but({ findings: [] }), /findings/));
test('a field nobody would print is refused, not dropped: a score, for example', () => {
  refused(but({ score: 95 }), /"score" isn't a known field/);
  refused(but({ findings: [{ ...finding(), level: 'CRITICAL' }] }), /finding 1: "level"/);
});
test('one evidence with commas stays one, and a text where a list belongs is refused', () => {
  assert.deepEqual(check(but({ findings: [finding({ evidence: ['no banner, no policy, no contact'] })] })).findings[0]!.evidence, ['no banner, no policy, no contact']);
  refused(but({ findings: [{ ...finding(), evidence: 'no banner, no policy' }] }), /isn't a list/);
});
test('an answer, an area or a format nobody knows is refused', () => {
  refused(but({ findings: [{ ...finding(), answer: 'fine' }] }), /"answer" is "fine"/);
  refused(but({ findings: [{ ...finding(), area: 'nis2' }] }), /"area" is "nis2"/);
  refused(but({ read: true }), /"read" is true/);
  refused(but({ format: 2 }), /format 1/);
  refused(but({ why: null }), /"why" isn't text/);
});
test('empty text is refused', () => {
  refused(but({ findings: [finding({ text: ' \u200b\n' })] }), /finding 1: "text" is empty/);
  refused(but({ findings: [finding({ evidence: ['a', ''] })] }), /evidence 2 is empty/);
});
test('a date that doesn\'t exist is refused, not moved to March', () => {
  refused(but({ at: '2026-02-31T10:00:00.000Z' }), /"at"/);
  refused(but({ at: '15/12/2026' }), /"at"/);
  refused(but({ at: '2026-13-01T10:00:00.000Z' }), /"at" isn't a date/);
});
test('only web addresses are addresses', () => {
  refused(but({ url: 'bakery' }), /"url" isn't a web address/);
  refused(but({ finalUrl: 'javascript:alert(1)' }), /"finalUrl" isn't a web address/);
});
test('things that aren\'t an audit at all are refused', () => { for (const v of [null, [], 'audit', 3]) refused(v, /isn't an object/); });

test('an audit that contradicts itself is refused', () => {
  refused(but({ findings: [finding({ answer: 'ok', text: 'There is one' }), finding()] }), /"phone" is ok and a problem/);
  refused(but({ findings: [finding(), finding()] }), /there twice/);
  refused({ ...unread(), findings: [finding({ answer: 'ok' })] }, /wasn't read, but "phone" is ok/);
  refused({ ...unread(), finalUrl: 'https://bakery.example/' }, /wasn't read, but there's a "finalUrl"/);
  refused(but({ finalUrl: null }), /was read, but "finalUrl" is null/);
  refused(but({ read: 'partly' }), /"why" is empty/);
  refused(but({ why: 'it was slow' }), /was read, but "why" says: it was slow/);
});
test('ok next to "a person has to look" is no contradiction', () => {
  check(but({ findings: [finding({ id: 'axe', answer: 'ok' }), finding({ id: 'axe', answer: 'not checked', text: 'Contrast (color-contrast): a person has to look' })] }));
});
test('invisible and control characters are taken out', () => {
  assert.equal(check(but({ findings: [finding({ text: 'Ba\u200bker\u001b[2J  y\n\tshop\u202e' })] })).findings[0]!.text, 'Baker [2J y shop');
});
