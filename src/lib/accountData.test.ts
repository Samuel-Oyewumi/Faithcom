import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';

const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
};
const { merge, removeSnapshot, same, takeSnapshot, writeSnapshot } = await import('./accountData');
beforeEach(() => store.clear());

const NAME = 'faithcom-user-name', VOICE = 'faithcom-fish-voice-id', SPEED = 'faithcom-playback-speed', MIX = 'faithcom-mix';
const CONFESSIONS = 'faithcom-confessions', NOTES = 'faithcom-notes', MARKS = 'faithcom-bookmarks', ACTIVITY = 'faithcom-activity';

test('a new phone gets everything the account has', () => {
  const account = { [NAME]: 'Ada', [VOICE]: 'v1', [CONFESSIONS]: { a: { id: 'a', text: 'I am' } }, [MARKS]: ['BSB_PSA_23'] };
  assert.deepEqual(merge(null, {}, account), account);
  assert.equal(writeSnapshot(account), true);
  assert.deepEqual(takeSnapshot(), account);
  assert.equal(writeSnapshot(account), false);
});

test('the first sign-in adds what is on the phone to the account', () => {
  const merged = merge(null,
    { [NAME]: 'Phone', [VOICE]: 'new', [SPEED]: '1', [CONFESSIONS]: { a: 1 }, [MARKS]: ['x', 'y'] },
    { [NAME]: 'Account', [VOICE]: 'old', [SPEED]: '0.8', [CONFESSIONS]: { b: 2 }, [MARKS]: ['y', 'z'] });
  assert.deepEqual(merged, { [NAME]: 'Phone', [VOICE]: 'new', [SPEED]: '0.8', [CONFESSIONS]: { b: 2, a: 1 }, [MARKS]: ['x', 'y', 'z'] });
});

test('changes and deletions on two phones all count', () => {
  const before = { [CONFESSIONS]: { a: 1, b: 1, c: 1 }, [MARKS]: ['x', 'y'], [SPEED]: '1' };
  const merged = merge(before,
    { [CONFESSIONS]: { b: 2, c: 1, d: 1 }, [MARKS]: ['y', 'p'], [SPEED]: '1' },
    { [CONFESSIONS]: { a: 1, b: 1, e: 1 }, [MARKS]: ['x', 'q'], [SPEED]: '1.2' });
  assert.deepEqual(merged, { [CONFESSIONS]: { b: 2, e: 1, d: 1 }, [MARKS]: ['p', 'q'], [SPEED]: '1.2' });
});

test('something deleted on one phone but edited on the other is kept', () => {
  assert.deepEqual(merge({ [CONFESSIONS]: { a: 1 } }, { [CONFESSIONS]: {} }, { [CONFESSIONS]: { a: 2 } }), { [CONFESSIONS]: { a: 2 } });
  assert.deepEqual(merge({ [CONFESSIONS]: { a: 1 } }, { [CONFESSIONS]: { a: 2 } }, { [CONFESSIONS]: {} }), { [CONFESSIONS]: { a: 2 } });
});

test('two different notes on one chapter are both kept, once', () => {
  const merged = merge(null, { [NOTES]: { ch: 'mine' } }, { [NOTES]: { ch: 'theirs' } });
  assert.deepEqual(merged, { [NOTES]: { ch: 'mine\n\ntheirs' } });
  assert.deepEqual(merge(null, { [NOTES]: { ch: 'mine' } }, merged), merged);
});

test('what was heard is added up without counting twice', () => {
  const day = (lastDay: string, streak: number, verses: number) => ({ [ACTIVITY]: { lastDay, streak, confessions: 0, verses } });
  assert.deepEqual(merge(day('2026-12-9', 3, 10), day('2026-12-10', 4, 15), day('2026-12-9', 3, 12)), day('2026-12-10', 4, 17));
  assert.deepEqual(merge(day('2026-12-10', 4, 15), day('2026-12-10', 4, 15), day('2026-12-10', 4, 17)), day('2026-12-10', 4, 17));
  assert.deepEqual(merge(null, day('2026-12-9', 9, 5), day('2026-12-10', 1, 7)), day('2026-12-10', 1, 12));
});

test('damaged or missing data never deletes the account copy', () => {
  store.set(CONFESSIONS, '{broken');
  store.set(MARKS, '{"not":"a list"}');
  assert.deepEqual(takeSnapshot(), {});
  const account = { [CONFESSIONS]: { a: 1 }, [MARKS]: ['x'] };
  assert.deepEqual(merge(account, {}, account), account);
  assert.deepEqual(merge(account, account, { [CONFESSIONS]: 'wrong', [MARKS]: null }), account);
});

test('a sound that is only on the other phone is not chosen here', () => {
  store.set(MIX, '{"ambience":"rain","music":"none"}');
  assert.equal(writeSnapshot({ [MIX]: '{"ambience":"own-1","music":"none"}' }), false);
  assert.equal(writeSnapshot({ [MIX]: '{"ambience":"fire","music":"none"}' }), true);
  assert.equal(JSON.parse(store.get(MIX)!).ambience, 'fire');
});

test('the order the database returns things in does not matter', () => {
  assert.equal(same({ a: 1, b: { c: 2, d: 3 } }, { b: { d: 3, c: 2 }, a: 1 }), true);
  assert.equal(same(['a', 'b'], ['b', 'a']), false);
});

test('signing out leaves nothing personal but keeps the rest', () => {
  store.set(NAME, 'Ada');
  store.set('faithcom-search-history', '["healing"]');
  store.set('faithcom-server', 'http://192.168.0.3:3000');
  removeSnapshot();
  assert.deepEqual([...store.keys()], ['faithcom-server']);
});
