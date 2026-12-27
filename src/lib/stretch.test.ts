import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stretchVoice } from './stretch';

const RATE = 44100;
// Like a voice: a low note with overtones
const note = (hz: number, seconds: number) =>
  Float32Array.from({ length: RATE * seconds }, (_, i) => [1, 2, 3, 4].reduce((s, h) => s + (0.3 / h) * Math.sin((2 * Math.PI * hz * h * i) / RATE), 0));

const level = (x: Float32Array, hz: number, from: number, n: number) => {
  let p = 0;
  let q = 0;
  for (let i = 0; i < n; i++) {
    p += x[from + i] * Math.cos((2 * Math.PI * hz * i) / RATE);
    q += x[from + i] * Math.sin((2 * Math.PI * hz * i) / RATE);
  }
  return (2 * Math.hypot(p, q)) / n;
};

test('changes the length but keeps the note and the loudness', () => {
  for (const speed of [0.5, 0.8, 1.25, 2]) {
    for (const hz of [90, 210]) {
      const [out] = stretchVoice([note(hz, 2)], speed, RATE);
      assert.equal(out.length, Math.round((RATE * 2) / speed));
      for (let at = RATE * 0.1; at < out.length - RATE * 0.3; at += RATE * 0.1) {
        const now = level(out, hz, Math.round(at), RATE / 10);
        assert.ok(Math.abs(now / 0.3 - 1) < 0.1, `${hz} Hz at ${speed}x: ${now.toFixed(3)} at ${at / RATE}s`);
      }
    }
  }
});

test('normal speed leaves the recording alone', () => {
  const voice = [note(120, 1)];
  assert.equal(stretchVoice(voice, 1, RATE), voice);
});

test('both sides of a stereo recording stay together', () => {
  const x = note(150, 1);
  const [a, b] = stretchVoice([x, x.map((v) => v / 2)], 0.75, RATE);
  assert.ok(a.every((v, i) => Math.abs(v / 2 - b[i]) < 1e-5));
});
