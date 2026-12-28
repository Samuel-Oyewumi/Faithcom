import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanVoice } from './cleanVoice';

const SR = 44100;
const at = (s: number) => Math.round(s * SR);

/** Three "phrases" with pauses between them, over a little room noise. */
function recording() {
  const out = new Float32Array(at(6));
  let seed = 1;
  for (let i = 0; i < out.length; i++) {
    seed = (seed * 16807) % 2147483647;
    out[i] = (seed / 2147483647 - 0.5) * 0.002;
  }
  for (const [from, to] of [[0.5, 1.8], [2.6, 3.9], [4.6, 5.6]]) {
    for (let i = at(from); i < at(to); i++) {
      const t = i / SR;
      const edge = Math.min(1, (t - from) / 0.03, (to - t) / 0.03);
      out[i] += edge * (0.7 + 0.3 * Math.sin(2 * Math.PI * 4 * t)) * (0.2 * Math.sin(2 * Math.PI * 130 * t) + 0.1 * Math.sin(2 * Math.PI * 900 * t));
    }
  }
  return out;
}

function addKnock(to: Float32Array, time: number) {
  for (let i = 0; i < at(0.06); i++) to[at(time) + i] += 0.5 * Math.exp(-i / at(0.012)) * Math.sin((2 * Math.PI * 180 * i) / SR);
}

const loudest = (s: Float32Array, from: number, to: number) => s.subarray(at(from), at(to)).reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const power = (s: Float32Array, from: number, to: number) => Math.sqrt(s.subarray(at(from), at(to)).reduce((sum, v) => sum + v * v, 0) / at(to - from));

test('knocks in the pauses are taken out', () => {
  const dirty = recording();
  addKnock(dirty, 2.2);
  addKnock(dirty, 4.25);
  const { samples, knocks } = cleanVoice(dirty, SR);
  assert.equal(knocks, 2);
  assert.ok(loudest(dirty, 2.1, 2.4) > 0.3);
  assert.ok(loudest(samples, 2.1, 2.4) < 0.01, String(loudest(samples, 2.1, 2.4)));
  assert.ok(loudest(samples, 4.15, 4.4) < 0.01);
});

test('a longer thump that rings on is taken out, a short word is not', () => {
  const dirty = recording();
  for (let i = 0; i < at(0.25); i++) dirty[at(2.12) + i] += 0.5 * Math.exp(-i / at(0.04)) * Math.sin((2 * Math.PI * 110 * i) / SR);
  for (let i = 0; i < at(0.2); i++) dirty[at(4.15) + i] += 0.2 * Math.sin((Math.PI * i) / at(0.2)) * Math.sin((2 * Math.PI * 140 * i) / SR);
  const { samples, knocks } = cleanVoice(dirty, SR);
  assert.equal(knocks, 1);
  assert.ok(loudest(samples, 2.1, 2.4) < 0.02, String(loudest(samples, 2.1, 2.4)));
  assert.ok(loudest(samples, 4.2, 4.3) > 0.17);
});

test('the voice itself is left alone', () => {
  const clean = recording();
  const { samples, knocks } = cleanVoice(clean, SR);
  assert.equal(knocks, 0);
  assert.equal(samples.length, clean.length);
  for (const [from, to] of [[0.5, 1.8], [2.6, 3.9], [4.6, 5.6]]) {
    const ratio = power(samples, from, to) / power(clean, from, to);
    assert.ok(ratio > 0.93 && ratio < 1.03, String(ratio));
  }
});

test('a soft sound by itself is kept, as it may be the end of a word', () => {
  const soft = recording();
  for (let i = 0; i < at(0.05); i++) soft[at(2.2) + i] += 0.018 * Math.sin((2 * Math.PI * 2000 * i) / SR);
  const { samples, knocks } = cleanVoice(soft, SR);
  assert.equal(knocks, 0);
  assert.ok(loudest(samples, 2.2, 2.25) > 0.015);
});

test('deep rumble is removed', () => {
  const rumble = Float32Array.from({ length: at(2) }, (_, i) => 0.3 * Math.sin((2 * Math.PI * 25 * i) / SR));
  assert.ok(power(cleanVoice(rumble, SR).samples, 0.5, 1.5) < power(rumble, 0.5, 1.5) * 0.15);
});
