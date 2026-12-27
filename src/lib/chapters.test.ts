import { test } from 'node:test';
import assert from 'node:assert/strict';
import { neighbourChapter } from './chapters';

const books = [
  { id: 'GEN', name: 'Genesis', chapterCount: 50 },
  { id: 'EXO', name: 'Exodus', chapterCount: 40 },
];
const go = (id: string, chapter: number, step: 1 | -1) => {
  const n = neighbourChapter(books, id, chapter, step);
  return n && `${n.book.id} ${n.chapter}`;
};

test('moves within a book and across books', () => {
  assert.equal(go('GEN', 3, 1), 'GEN 4');
  assert.equal(go('GEN', 50, 1), 'EXO 1');
  assert.equal(go('EXO', 1, -1), 'GEN 50');
});

test('stops at both ends', () => {
  assert.equal(go('GEN', 1, -1), null);
  assert.equal(go('EXO', 40, 1), null);
  assert.equal(go('XXX', 1, 1), null);
});
