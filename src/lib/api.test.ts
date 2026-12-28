import { test } from 'node:test';
import assert from 'node:assert/strict';
import { askVoiceServer, Problem, problemText } from './api';

const answer = (make: () => Promise<Response>, onLine = true) => {
  Object.defineProperty(globalThis, 'navigator', { value: { onLine }, configurable: true });
  globalThis.fetch = make as typeof fetch;
  return askVoiceServer('/x', {}).then((d) => d, (e) => { assert.ok(e instanceof Problem); return e.message; });
};
const reply = (body: string, status = 200) => async () => new Response(body, { status });

test('each voice problem says what is wrong', async (t) => {
  t.mock.method(console, 'error', () => {});
  assert.deepEqual(await answer(reply('{"a":1}')), { a: 1 });
  assert.match(await answer(reply('{}'), false), /offline/);
  assert.match(await answer(async () => { throw new TypeError('Failed to fetch'); }), /did not answer/);
  assert.match(await answer(reply('{"error":"x"}', 401)), /Fish Audio key/);
  assert.match(await answer(reply('{"error":"x"}', 500)), /just now/);
  assert.match(await answer(reply('<!doctype html>')), /just now/);
});

test('a problem that is not known gets the plain message', () => {
  assert.equal(problemText(new Error('x is undefined'), 'Try again.'), 'Try again.');
  assert.equal(problemText(new Problem('You are offline.'), 'Try again.'), 'You are offline.');
});
