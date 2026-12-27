import { test } from 'node:test';
import assert from 'node:assert/strict';
import { asDelivery, asVoiceStyle, buildUpDelivery, directText } from './voiceStyle';

const TONE = '[calm, slow and reverent, like a quiet prayer]';
const VERSES = [
  'The LORD is my shepherd; I shall not want.',
  'Yea, though I walk through the valley of the shadow of death, I will fear no evil: for thou art with me; thy rod and thy staff they comfort me.',
  'I am full of power by the Spirit of God. I walk in victory!',
  'He said, \u201cPeace, be still.\u201d And the wind ceased, and there was a great calm.',
];

test('meditative adds a calm tone, breaks inside and long breaks between sentences', () => {
  assert.equal(directText(VERSES[0], 'meditative'), `${TONE} The LORD is my shepherd; [break] I shall not want.`);
  assert.equal(
    directText(VERSES[2], 'meditative'),
    `${TONE} I am full of power by the Spirit of God. [long-break] ${TONE} I walk in victory!`,
  );
});

test('at most two breaks per sentence, at the strongest points', () => {
  const out = directText(VERSES[1], 'meditative');
  assert.equal(out.match(/\[break\]/g)?.length, 2);
  assert.match(out, /no evil: \[break\] for thou art with me; \[break\] thy rod/);
});

test('the spoken words never change in any style', () => {
  for (const v of VERSES) {
    for (const style of ['meditative', 'natural', 'bold', 'intense'] as const) {
      assert.equal(directText(v, style).replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim(), v);
    }
  }
});

test('bold and intense use short cues and leave no gaps to fill', () => {
  assert.equal(directText(VERSES[2], 'bold'), '[confident] I am full of power by the Spirit of God. [confident] I walk in victory!');
  for (const style of ['bold', 'intense'] as const) assert.ok(!directText(VERSES[2], style).includes('break]'));
});

test('words in square brackets are still spoken', () => {
  assert.equal(directText('hath not the Father: [but] he that acknowledgeth', 'natural'), 'hath not the Father: but he that acknowledgeth');
});

test('numbers and references are not split', () => {
  assert.ok(!directText('Read John 3:16 to 1,000 people today.', 'meditative').includes('[break]'));
});

test('building up starts steady and always ends intense', () => {
  const run = (total: number) => Array.from({ length: total }, (_, i) => buildUpDelivery(i, total)).join(' ');
  assert.equal(run(1), 'intense');
  assert.equal(run(2), 'natural intense');
  assert.equal(run(3), 'natural bold intense');
  assert.equal(run(7), 'natural natural bold bold bold intense intense');
  assert.deepEqual([0, 1, 2, 4, 50].map((n) => buildUpDelivery(n, null)), ['natural', 'natural', 'bold', 'intense', 'intense']);
  assert.equal(asDelivery('intense'), 'intense');
  assert.equal(asVoiceStyle('intense'), 'meditative'); // not a style to pick by itself
});

test('unknown styles fall back to meditative', () => {
  assert.equal(asVoiceStyle('nope'), 'meditative');
  assert.equal(asVoiceStyle('bold'), 'bold');
});
