import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sceneFor } from './scenes';
import { AMBIENCE_BEDS } from './audioMix';

test('every background sound has its scene', () => {
  assert.deepEqual(AMBIENCE_BEDS.map((b) => sceneFor(b.id)), ['night', 'rain', 'wind', 'fire', 'dawn']);
});

test("the listener's own sound gets the night sky", () => {
  assert.equal(sceneFor('own:123'), 'night');
});
