import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check } from '../src/check.ts';
import { compare, type Kind } from '../src/compare.ts';
import type { Answer, Audit, Finding } from '../src/types.ts';
import { but, example, finding, unread } from './help.ts';

const OLD = '2026-11-03T09:12:00.000Z';
const then = (...findings: Finding[]) => check(but({ at: OLD, findings })), now = (...findings: Finding[]) => check(but({ findings }));
const kinds = (a: Audit, b: Audit) => compare(a, b).changes.map(c => c.kind);
const phone = (answer: Answer) => finding({ answer, text: `phone: ${answer}` });
const rule = (name: string, answer: Answer = 'problem') => finding({ id: 'axe', area: 'accessibility', answer, text: `Something (${name})${answer === 'problem' ? '' : ': a person has to look'}` });
const clean = finding({ id: 'axe', area: 'accessibility', answer: 'ok', text: 'axe-core found no accessibility mistakes' });
const broken = finding({ id: 'axe', area: 'accessibility', answer: 'not checked', text: 'axe-core didn\'t run: it stopped (timeout)' });

// The original said "no change" for everything it couldn't tell, last month's 0 included.
for (const [a, b, kind] of [
  ['ok', 'problem', 'new'], ['problem', 'problem', 'still there'], ['problem', 'ok', 'fixed'], ['ok', 'ok', undefined],
  ['problem', 'not checked', 'can\'t compare'], ['ok', 'not checked', 'can\'t compare'], ['not checked', 'problem', 'can\'t compare'], ['not checked', 'ok', 'can\'t compare'], ['not checked', 'not checked', 'can\'t compare'],
] as [Answer, Answer, Kind | undefined][])
  test(`${a}, then ${b}: ${kind ?? 'only counted'}`, () => {
    const c = compare(then(phone(a)), now(phone(b)));
    assert.deepEqual(c.changes.map(x => x.kind), kind ? [kind] : []);
    assert.equal(c.okBoth, kind ? 0 : 1);
  });

test('a problem that wasn\'t checked this time says what it was and what it is', () => {
  assert.deepEqual(compare(then(phone('problem')), now(phone('not checked'))).changes, [{ kind: 'can\'t compare', text: 'phone: not checked', why: 'Then: a problem. Now: not checked.' }]);
});
test('a fixed problem is shown in the words it had', () => assert.equal(compare(then(phone('problem')), now(phone('ok'))).changes[0]!.text, 'phone: problem'));
test('a check only one audit has can\'t be compared', () => {
  const other = finding({ id: 'email', text: 'No email' });
  assert.deepEqual(kinds(then(phone('ok')), now(phone('ok'), other)), ['can\'t compare']);
  assert.deepEqual(kinds(then(phone('ok'), other), now(phone('ok'))), ['can\'t compare']);
});
test('ok in one place and not checked in another isn\'t ok', () => {
  assert.deepEqual(kinds(then(phone('problem')), now(phone('ok'), phone('not checked'))), ['can\'t compare']);
});
test('a number that changed in a sentence doesn\'t make it another problem', () => {
  assert.deepEqual(kinds(then(finding({ text: 'Too wide (716)' })), now(finding({ text: 'Too wide (650)' }))), ['still there']);
});

test('accessibility rules are compared one by one', () => {
  const c = compare(then(rule('image-alt'), rule('label')), now(rule('label'), rule('html-has-lang')));
  assert.deepEqual(c.changes.map(x => [x.kind, x.text]), [['new', 'Something (html-has-lang)'], ['still there', 'Something (label)'], ['fixed', 'Something (image-alt)']]);
  assert.deepEqual(kinds(then(rule('label')), now(clean)), ['fixed']);
  assert.deepEqual(kinds(then(clean), now(rule('label'))), ['new']);
  assert.equal(compare(then(clean), now(clean)).okBoth, 1);
});
test('a rule that\'s broken in one place and unsure in another is a problem', () => {
  assert.deepEqual(kinds(then(rule('label')), now(rule('label', 'not checked'), rule('label'))), ['still there']);
});
test('a rule isn\'t fixed because axe-core didn\'t run, or didn\'t see the whole page', () => {
  assert.deepEqual(kinds(then(rule('label')), now(broken)), ['can\'t compare']);
  assert.deepEqual(kinds(then(broken), now(rule('label'))), ['can\'t compare']);
  const partly = check(but({ read: 'partly', why: 'it kept loading', findings: [rule('image-alt')] }));
  const c = compare(then(rule('label'), rule('image-alt')), partly);
  assert.deepEqual(c.changes.map(x => [x.kind, x.text]), [['still there', 'Something (image-alt)'], ['can\'t compare', 'Something (label)']]);
  assert.deepEqual(kinds(then(rule('label')), now(phone('ok'))), ['can\'t compare', 'can\'t compare']);
});

test('the bakery: every check is counted once', () => {
  const c = compare(example('bakery-before'), example('bakery')), n = (k: Kind) => c.changes.filter(x => x.kind === k).length;
  assert.deepEqual([n('new'), n('still there'), n('can\'t compare'), n('fixed'), c.okBoth], [2, 4, 5, 5, 3]);
});
test('after an unread page nothing counts as fixed', () => assert.ok(kinds(example('bakery-before'), unread()).every(k => k === 'can\'t compare')));

test('another site, another page, or an audit that isn\'t older is refused', () => {
  const at = { at: OLD };
  assert.throws(() => compare(check(but({ ...at, url: 'https://butcher.example/' })), example('bakery')), /another page: https:\/\/butcher\.example\//);
  assert.throws(() => compare(check(but({ ...at, url: 'https://bakery.example/en' })), example('bakery')), /another page/);
  assert.throws(() => compare(check(but({ ...at, url: 'https://bakery.example/?page=2' })), example('bakery')), /another page/);
  assert.throws(() => compare(example('bakery'), example('bakery-before')), /isn't older/);
  assert.throws(() => compare(example('bakery'), example('bakery')), /isn't older/);
  compare(check(but({ ...at, url: 'http://www.bakery.example/' })), example('bakery'));
});
