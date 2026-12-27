import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verseText } from './verseText';

test('keeps a space where the words of Jesus are split', () => {
  assert.equal(verseText([{ text: 'My peace I give to you. I', wordsOfJesus: true }, 'do not give to you']), 'My peace I give to you. I do not give to you');
});

test('leaves footnotes out and does not put a space before punctuation', () => {
  assert.equal(verseText(['He gave', { noteId: 3 }, 'His one and only Son', { noteId: 4 }, ', that everyone']), 'He gave His one and only Son, that everyone');
});

test('poetry goes on new lines', () => {
  assert.equal(verseText([{ text: 'A song.' }, { lineBreak: true }, { text: 'God is our refuge,', poem: 1 }, { text: 'an ever-present help.', poem: 2 }]), 'A song.\nGod is our refuge,\nan ever-present help.');
});
