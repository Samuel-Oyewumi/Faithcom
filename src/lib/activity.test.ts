import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { addActivity, getActivity } from './activity';
import { addSaidToday } from './confessionsStore';

const data = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => data.get(k) ?? null,
  setItem: (k: string, v: string) => void data.set(k, v),
};
beforeEach(() => data.clear());

test('a new user starts at zero', () => {
  assert.deepEqual(getActivity(), { streak: 0, confessions: 0, verses: 0 });
});

test('counts what was heard and one streak day per date, across a new year', () => {
  addActivity('verses', new Date(2026, 11, 31, 8));
  addActivity('verses', new Date(2026, 11, 31, 23));
  addActivity('confessions', new Date(2027, 0, 1, 0, 5));
  assert.deepEqual(getActivity(new Date(2027, 0, 1, 9)), { streak: 2, confessions: 1, verses: 2 });
});

test('a streak lasts through the next day, then ends, but totals stay', () => {
  addActivity('verses', new Date(2026, 11, 27));
  assert.equal(getActivity(new Date(2026, 11, 28, 22)).streak, 1);
  assert.deepEqual(getActivity(new Date(2026, 11, 29)), { streak: 0, confessions: 0, verses: 1 });
  addActivity('verses', new Date(2026, 11, 29));
  assert.equal(getActivity(new Date(2026, 11, 29)).streak, 1);
});

test('confessions already counted today are carried over once', () => {
  const now = new Date(2026, 11, 27, 12);
  addSaidToday('peace-1', now);
  addSaidToday('peace-1', now);
  addActivity('confessions', now);
  assert.deepEqual(getActivity(now), { streak: 1, confessions: 3, verses: 0 });
});
