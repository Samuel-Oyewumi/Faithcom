import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PHOTOS, pictureFor } from './scenes';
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

const psalm23 = [
  'The LORD is my shepherd; I shall not want.', 'He makes me lie down in green pastures; He leads me beside quiet waters.',
  'He restores my soul; He guides me in the paths of righteousness', 'Even though I walk through the valley of the shadow of death',
  'You prepare a table before me', 'Surely goodness and mercy will follow me, and I will dwell in the house of the LORD',
].map((text) => ({ text }));
const photos = (sound: string) => psalm23.map((_, i) => pictureFor(sound, 23, i, psalm23).photo?.url.replace(/.*\/|\.jpg/g, ''));

test('photographs follow the words', () => {
  assert.deepEqual(photos('none'), ['green-pasture', 'still-water', 'forest-path', 'dark-valley', 'table', 'stone-gate']);
});

test('every photograph turns up, and none stays longer than three verses', () => {
  for (const word of ['nothing here', 'the house of Israel']) {
    const verses = Array.from({ length: 60 }, () => ({ text: word }));
    const seen = verses.map((_, i) => pictureFor('none', 5, i, verses).photo!.url);
    for (let i = 3; i < seen.length; i++) assert.ok(new Set(seen.slice(i - 3, i + 1)).size > 1, word + ' stuck at ' + i);
    if (word === 'nothing here') assert.equal(new Set(seen).size, PHOTOS.length);
  }
});

test('the weather suits the picture, and the fire stays a fire', () => {
  assert.equal(pictureFor('rain', 23, 0, psalm23).weather, 'rain');
  assert.equal(pictureFor('rain', 23, 4, psalm23).photo?.url, '/watch/table.jpg');
  assert.equal(pictureFor('rain', 23, 4, psalm23).weather, undefined); // it does not rain indoors
  const plain = Array.from({ length: 60 }, () => ({ text: 'and he said' }));
  assert.equal(plain.some((_, i) => { const p = pictureFor('rain', 1, i, plain).photo!; return p.dry || p.indoors; }), false);
  assert.equal(pictureFor('fire', 23, 0, psalm23).photo, undefined);
});
