import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchBible, stemsOf } from './search';

const BIBLE = [
  ['PSA', 'Psalm', 23, 1, 'The LORD is my shepherd;\nI shall not want.'],
  ['PSA', 'Psalm', 46, 1, 'God is our refuge and strength, an ever-present help in times of trouble.'],
  ['PSA', 'Psalm', 62, 8, 'Trust in Him at all times, O people; pour out your hearts before Him. God is our refuge.'],
  ['JHN', 'John', 3, 16, 'For God so loved the world that He gave His one and only Son'],
  ['1JN', '1 John', 3, 16, 'By this we know what love is: Jesus laid down His life for us'],
  ['ISA', 'Isaiah', 40, 31, 'But those who wait upon the LORD will renew their strength'],
].map(([bookId, book, chapter, verse, text]) => ({ bookId, book, chapter, verse, text, stems: stemsOf(String(text)) })) as Parameters<typeof searchBible>[0];

const find = (q: string) => searchBible(BIBLE, q).verses.map((v) => `${v.bookId} ${v.chapter}:${v.verse}`);

test('small words may differ from the Bible used', () => {
  assert.deepEqual(find('God is my refuge').sort(), ['PSA 46:1', 'PSA 62:8']);
  assert.deepEqual(find('the lord is my shepherd, I shall not want'), ['PSA 23:1']);
});

test('the exact words come first', () => {
  assert.equal(find('refuge and strength')[0], 'PSA 46:1');
});

test('other forms of a word are found', () => {
  assert.deepEqual(find('God loves the world'), ['JHN 3:16']);
  assert.deepEqual(find('God loveth the world'), ['JHN 3:16']);
});

test('the nearest verses are offered when none has every word', () => {
  const r = searchBible(BIBLE, 'mighty refuge');
  assert.equal(r.closest, true);
  assert.equal(r.verses.length, 2);
});

test('a reference opens that place', () => {
  assert.deepEqual(find('John 3:16'), ['JHN 3:16']);
  assert.deepEqual(find('1 john 3 16'), ['1JN 3:16']);
  assert.deepEqual(find('Psalms 46'), ['PSA 46:1']);
});

test('every match is counted, though only the best 50 are listed', () => {
  const many = Array.from({ length: 120 }, (_, i) => ({ ...BIBLE[0], verse: i + 1 }));
  const r = searchBible(many, 'shepherd');
  assert.equal(r.total, 120);
  assert.equal(r.verses.length, 50);
  assert.equal(searchBible(BIBLE, 'zzzz').total, 0);
});

test('nothing sensible finds nothing', () => {
  assert.deepEqual(find('zzzz'), []);
  assert.deepEqual(find('?!'), []);
});
