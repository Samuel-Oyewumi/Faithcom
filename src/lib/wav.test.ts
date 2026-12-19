import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeWav } from './wav';

const str = (v: DataView, at: number, n: number) => String.fromCharCode(...new Uint8Array(v.buffer, at, n));

test('encodeWav writes a valid stereo 16-bit PCM header', () => {
  const left = new Float32Array([0, 0.5, -0.5, 1]);
  const right = new Float32Array([0, -1, 2, -2]); // out-of-range values are clipped
  const v = new DataView(encodeWav([left, right], 44100));

  assert.equal(v.byteLength, 44 + 4 * 2 * 2);
  assert.equal(str(v, 0, 4), 'RIFF');
  assert.equal(v.getUint32(4, true), v.byteLength - 8);
  assert.equal(str(v, 8, 4), 'WAVE');
  assert.equal(v.getUint16(20, true), 1); // PCM
  assert.equal(v.getUint16(22, true), 2); // channels
  assert.equal(v.getUint32(24, true), 44100);
  assert.equal(v.getUint32(28, true), 44100 * 4);
  assert.equal(v.getUint16(32, true), 4);
  assert.equal(v.getUint16(34, true), 16);
  assert.equal(str(v, 36, 4), 'data');
  assert.equal(v.getUint32(40, true), 16);
});

test('encodeWav interleaves channels and scales/clips samples', () => {
  const v = new DataView(encodeWav([new Float32Array([0.5, 1]), new Float32Array([-1, 3])], 8000));
  assert.equal(v.getInt16(44, true), Math.round(0.5 * 0x7fff)); // L0
  assert.equal(v.getInt16(46, true), -0x8000); // R0
  assert.equal(v.getInt16(48, true), 0x7fff); // L1
  assert.equal(v.getInt16(50, true), 0x7fff); // R1 clipped
});

test('encodeWav rejects empty input', () => {
  assert.throws(() => encodeWav([], 44100));
});
