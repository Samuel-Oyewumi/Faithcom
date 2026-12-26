import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeMp3 } from './mp3';

const tone = (seconds: number, rate: number, hz: number) =>
  Float32Array.from({ length: seconds * rate }, (_, i) => 0.5 * Math.sin((2 * Math.PI * hz * i) / rate));

test('encodeMp3 writes 128 kbps MP3 frames and reports progress', async () => {
  const progress: number[] = [];
  const chunks = await encodeMp3([tone(5, 44100, 440), tone(5, 44100, 660)], 44100, 128, (p) => progress.push(p));
  const bytes = Buffer.concat(chunks);

  assert.equal(bytes[0], 0xff); // frame sync
  assert.equal(bytes[1] & 0xfe, 0xfa); // MPEG-1 Layer III
  assert.equal(bytes[2] >> 4, 9); // 128 kbps
  assert.ok(Math.abs(bytes.length - 5 * 16000) < 2500, `unexpected size ${bytes.length}`);
  assert.equal(progress.at(-1), 1);
  assert.ok(progress.every((p, i) => i === 0 || p >= progress[i - 1]));
});

test('encodeMp3 accepts mono', async () => {
  const bytes = Buffer.concat(await encodeMp3([tone(1, 44100, 440)], 44100));
  assert.equal(bytes[0], 0xff);
  assert.equal(bytes[3] >> 6, 3); // mono channel mode
});

test('encodeMp3 rejects unsupported channel counts', async () => {
  await assert.rejects(() => encodeMp3([], 44100));
});
