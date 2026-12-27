import { test } from 'node:test';
import assert from 'node:assert/strict';
import { voiceKey, VoiceRequest } from './offline';

const base: VoiceRequest = { endpoint: '/api', voiceId: 'me', text: 'The LORD is my shepherd.', contentId: 'a', style: 'natural' };

test('the same words said the same way share a recording', () => {
  assert.equal(voiceKey(base), voiceKey({ ...base, contentId: 'b', stress: [] }));
});

test('another voice, style, stress or wording is another recording', () => {
  const others = [{ voiceId: 'new' }, { style: 'bold' as const }, { stress: [1] }, { text: 'The LORD is my light.' }];
  assert.equal(new Set([base, ...others.map((o) => ({ ...base, ...o }))].map(voiceKey)).size, 5);
});
