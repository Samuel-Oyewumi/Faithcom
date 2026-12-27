import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toggleWord, wordsIn } from './stress';
import { directText } from './voiceStyle';

const VERSE = 'But if the Spirit of him that raised up Jesus from the dead dwell in you, he shall also quicken your mortal bodies.';

test('a word is added, removed, and limited to three', () => {
  assert.deepEqual(toggleWord([], 3), [3]);
  assert.deepEqual(toggleWord([3], 1), [1, 3]);
  assert.deepEqual(toggleWord([1, 3], 3), [1]);
  assert.deepEqual(toggleWord([1, 2, 3], 4), [1, 2, 3]);
});

test('the cue goes right before the chosen word in every style', () => {
  const at = wordsIn(VERSE).indexOf('Spirit');
  assert.ok(directText(VERSE, 'natural', [at]).startsWith('But if the [emphasis] Spirit of him'));
  for (const style of ['meditative', 'natural', 'bold', 'intense'] as const) {
    const out = directText(VERSE, style, [at]);
    assert.equal(out.match(/\[emphasis\] Spirit/g)?.length, 1);
    assert.equal(out.replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim(), VERSE);
  }
});

test('a word number that is not in the verse, or not a number, is ignored', () => {
  assert.equal(directText('Jesus wept.', 'natural', [9, -1, 'x']), 'Jesus wept.');
  assert.equal(directText('Jesus wept.', 'natural', 'nonsense'), 'Jesus wept.');
});
