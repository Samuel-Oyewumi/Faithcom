import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { addSaidToday, confessionName, deleteConfession, getConfessions, getFavourites, getSaidToday, saveConfession, toggleFavourite } from './confessionsStore';

const data = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => data.get(k) ?? null,
  setItem: (k: string, v: string) => void data.set(k, v),
};
beforeEach(() => data.clear());

const mine = { id: 'custom-1', title: 'Personal Confession', text: 'I walk in the favour of God every day of my life.', category: 'identity' };

test('saving and deleting keeps every other confession', () => {
  saveConfession(mine);
  assert.equal(Object.keys(getConfessions()).length, 5);
  deleteConfession('custom-1');
  assert.deepEqual(Object.keys(getConfessions()).sort(), ['healing-1', 'identity-1', 'peace-1', 'provision-1']);
});

test('older confessions are named after their own words', () => {
  assert.equal(confessionName(mine), 'I walk in the favour of…');
  assert.equal(confessionName({ ...mine, title: 'Favour' }), 'Favour');
});

test('favourites switch on and off', () => {
  assert.deepEqual(toggleFavourite('peace-1'), ['peace-1']);
  assert.deepEqual(toggleFavourite('peace-1'), []);
  assert.deepEqual(getFavourites(), []);
});

test('the daily count starts again the next day', () => {
  const today = new Date(2026, 11, 27, 23, 59);
  addSaidToday('peace-1', today);
  addSaidToday('peace-1', today);
  assert.equal(getSaidToday(today)['peace-1'], 2);
  assert.deepEqual(getSaidToday(new Date(2026, 11, 28, 0, 1)), {});
});

test('damaged saved data does not break the library', () => {
  data.set('faithcom-confessions', '{broken');
  assert.equal(Object.keys(getConfessions()).length, 4);
});
