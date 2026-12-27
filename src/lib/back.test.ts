import { test } from 'node:test';
import assert from 'node:assert/strict';
import { visit } from './back';

const walk = (...pages: string[]) => pages.reduce<string[]>(visit, []);

test('back goes through the pages in order', () => {
  assert.deepEqual(walk('home', 'search', 'reading'), ['home', 'search', 'reading']);
});

test('going to and fro does not pile up, and Home starts afresh', () => {
  assert.deepEqual(walk('home', 'settings', 'profile', 'settings'), ['home', 'settings']);
  assert.deepEqual(walk('welcome', 'signin', 'clone', 'home'), ['home']);
});
