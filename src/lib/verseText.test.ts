import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitTitle, verseText } from './verseText';

test('a psalm title is kept apart from the reading', () => {
  const parts = [{ text: 'A Psalm of David.', descriptive: true }, { text: 'The LORD is my shepherd;', poem: 1 }, { noteId: 50 }, { text: 'I shall not want.', poem: 2 }];
  assert.deepEqual(splitTitle('PSA', parts), { title: 'A Psalm of David.', text: 'The LORD is my shepherd;\nI shall not want.' });
});

test('scripture that is only marked like a title is still read', () => {
  const parts = [{ text: 'This is the burden of the word of the LORD.', descriptive: true }, 'Thus declares the LORD'];
  assert.deepEqual(splitTitle('ZEC', parts), { title: '', text: 'This is the burden of the word of the LORD. Thus declares the LORD' });
});

test('King James paragraph marks and joined letters are tidied', () => {
  assert.equal(verseText(['¶ And John also was baptizing in Ænon']), 'And John also was baptizing in Aenon');
  assert.equal(verseText(['Render therefore unto Cæsar']), 'Render therefore unto Caesar');
});

test('keeps a space where the words of Jesus are split', () => {
  assert.equal(verseText([{ text: 'My peace I give to you. I', wordsOfJesus: true }, 'do not give to you']), 'My peace I give to you. I do not give to you');
});

test('leaves footnotes out and does not put a space before punctuation', () => {
  assert.equal(verseText(['He gave', { noteId: 3 }, 'His one and only Son', { noteId: 4 }, ', that everyone']), 'He gave His one and only Son, that everyone');
});

test('poetry goes on new lines', () => {
  assert.equal(verseText([{ text: 'A song.' }, { lineBreak: true }, { text: 'God is our refuge,', poem: 1 }, { text: 'an ever-present help.', poem: 2 }]), 'A song.\nGod is our refuge,\nan ever-present help.');
});
