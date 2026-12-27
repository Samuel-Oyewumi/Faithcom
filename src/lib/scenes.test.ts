import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pictureFor } from './scenes';
import { AMBIENCE_BEDS } from './audioMix';

test('a background sound keeps its scene while the landscape changes', () => {
  for (const [sound, scene] of [['rain', 'rain'], ['wind', 'wind'], ['fire', 'fire'], ['birds', 'dawn']]) {
    assert.ok(AMBIENCE_BEDS.some((b) => b.id === sound));
    const first = pictureFor(sound, 23, 0);
    const later = pictureFor(sound, 23, 2);
    assert.deepEqual([first.scene, later.scene], [scene, scene]);
    assert.notEqual(first.view, later.view);
  }
});

test('without one, or with the listener\'s own, every scene takes its turn for two verses', () => {
  for (const sound of ['none', 'own-123']) {
    const scenes = Array.from({ length: 10 }, (_, i) => pictureFor(sound, 23, i).scene);
    for (let i = 0; i < 10; i += 2) assert.equal(scenes[i], scenes[i + 1]);
    assert.equal(new Set(scenes).size, 5);
  }
});
