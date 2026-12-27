import { test } from 'node:test';
import assert from 'node:assert/strict';
import { neighbourChapter, readingTitle } from './chapters';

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

test('the place is said the way people say it', () => {
  const book = (id: string, name: string, chapterCount: number) => ({ id, name, chapterCount });
  assert.equal(readingTitle(book('ROM', 'Romans', 16), 6), 'Romans chapter 6.');
  assert.equal(readingTitle(book('PSA', 'Psalm', 150), 23), 'Psalm 23.');
  assert.equal(readingTitle(book('1JN', '1 John', 5), 4, 4), 'First John chapter 4, verse 4.');
  assert.equal(readingTitle(book('JUD', 'Jude', 1), 1), 'Jude.');
});
