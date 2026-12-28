import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { packBible, packedBooks, packedChapter, packedVerses, PackedBook } from './packedBible';
import { searchBible, stemsOf } from './search';

const bible: PackedBook[] = JSON.parse(readFileSync('public/bible/bsb.json', 'utf8'));

test('the Bible that comes with the app is whole', () => {
  const books = packedBooks(bible);
  assert.equal(books.length, 66);
  assert.equal(books.reduce((n, b) => n + b.chapterCount, 0), 1189);
  assert.ok(packedVerses(bible).length > 31000);
  assert.deepEqual(books.find((b) => b.id === 'PSA'), { id: 'PSA', name: 'Psalm', chapterCount: 150 });
  for (const b of bible) b.chapters.forEach((c, i) => assert.ok(c.length > 0 && c.every((v) => v[1]), `${b.id} ${i + 1}`));
});

test('a chapter keeps its title apart from its words', () => {
  const [first] = packedChapter(bible, 'PSA', 23);
  assert.equal(first.title, 'A Psalm of David.');
  assert.match(first.text, /^The LORD is my shepherd/);
  assert.equal(packedChapter(bible, 'JHN', 3)[15].number, 16);
  assert.deepEqual(packedChapter(bible, 'JHN', 99), []);
});

test('it can be searched', () => {
  const all = packedVerses(bible).map((v) => ({ ...v, stems: stemsOf(v.text) }));
  const at = (q: string) => { const v = searchBible(all, q).verses[0]; return `${v.book} ${v.chapter}:${v.verse}`; };
  assert.equal(at('John 3:16'), 'John 3:16');
  assert.equal(at('The LORD is my shepherd'), 'Psalm 23:1');
});

test('packing leaves out headings and names each chapter by its place', () => {
  const packed = packBible({ books: [{ id: 'PSA', name: 'Psalms', chapters: [{ chapter: { number: 1, content: [{ type: 'heading', content: ['x'] }, { type: 'verse', number: 1, content: ['Blessed'] }] } }] }] });
  assert.deepEqual(packed, [{ id: 'PSA', name: 'Psalm', chapters: [[[1, 'Blessed']]] }]);
});
