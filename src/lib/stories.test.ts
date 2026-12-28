import { test } from 'node:test';
import assert from 'node:assert/strict';
import { storyAt } from './stories';
import { pictureFor } from './scenes';
import { MAX_PARTS, motionFor, partNumbers } from './motion';

test('each part of Genesis has its own picture', () => {
  assert.equal(storyAt('GEN', 1, 1), 'g01-light');
  assert.equal(storyAt('GEN', 1, 25), 'g02-creatures');
  assert.equal(storyAt('GEN', 2, 3), 'g03-eden');
  assert.equal(storyAt('GEN', 7, 10), 'g08-animals-two-by-two');
  assert.equal(storyAt('GEN', 7, 11), 'g09-flood');
  assert.equal(storyAt('GEN', 50, 26), 'g24-joseph-forgives');
  assert.equal(storyAt('PSA', 23, 1), undefined);
});

test('every Genesis picture moves in its own way, within what can be drawn', () => {
  for (let chapter = 1; chapter <= 22; chapter++) {
    const motion = motionFor(storyAt('GEN', chapter, 1)!);
    assert.ok(motion.parts || motion.water, 'chapter ' + chapter);
    assert.ok((motion.parts?.length ?? 0) <= MAX_PARTS && (motion.rise?.length ?? 0) <= 2);
  }
  const { where, how } = partNumbers(motionFor('g09-flood'));
  assert.ok(where[2] > 0 && how[0] > 0 && where[6] === 0);
});

test('a drawn story is shown as it is, whatever the sound', () => {
  for (const sound of ['none', 'rain', 'fire']) {
    const picture = pictureFor(sound, 7, 11, [], { url: '/flood.jpg', motion: motionFor('g09-flood') });
    assert.equal(picture.photo?.url, '/flood.jpg');
    assert.equal(picture.weather, undefined);
  }
});
