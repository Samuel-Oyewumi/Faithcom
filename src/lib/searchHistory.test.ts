import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { addSearch, clearSearchHistory, getSearchHistory, removeSearch } from './searchHistory';

const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};
beforeEach(() => store.clear());

test('newest first, and searching again moves it to the top', () => {
  addSearch('God is my refuge');
  addSearch('John 3:16');
  addSearch('  god is my   refuge ');
  assert.deepEqual(getSearchHistory(), ['god is my refuge', 'John 3:16']);
});

test('keeps the last 20', () => {
  for (let i = 1; i <= 25; i++) addSearch(`word ${i}`);
  assert.equal(getSearchHistory().length, 20);
  assert.equal(getSearchHistory()[0], 'word 25');
});

test('one search or all of them can be deleted', () => {
  addSearch('peace');
  addSearch('joy');
  assert.deepEqual(removeSearch('peace'), ['joy']);
  clearSearchHistory();
  assert.deepEqual(getSearchHistory(), []);
});

test('empty searches and damaged data are ignored', () => {
  addSearch('   ');
  assert.deepEqual(getSearchHistory(), []);
  store.set('faithcom-search-history', '{broken');
  assert.deepEqual(getSearchHistory(), []);
});
