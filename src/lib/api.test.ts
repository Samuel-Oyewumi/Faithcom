import { test } from 'node:test';
import assert from 'node:assert/strict';
import { askVoiceServer, Problem, problemText } from './api';
import { supabase } from './supabase';

const SPEAK = '/api/voice/generate-fish';
let asked: { url: string; init: RequestInit }[] = [];
const answer = (make: () => Promise<Response>, onLine = true) => {
  asked = [];
  Object.defineProperty(globalThis, 'navigator', { value: { onLine }, configurable: true });
  globalThis.fetch = (async (url: string, init: RequestInit) => { asked.push({ url, init }); return make(); }) as typeof fetch;
  return askVoiceServer(SPEAK, { headers: { a: 'b' } }).then((d) => d, (e) => { assert.ok(e instanceof Problem); return e.message; });
};
const reply = (body: string, status = 200) => async () => new Response(body, { status });

test('asks the hosted voice server as the person who is signed in', async (t) => {
  t.mock.method(supabase.auth, 'getSession', async () => ({ data: { session: { access_token: 'me' } }, error: null }));
  assert.deepEqual(await answer(reply('{"a":1}')), { a: 1 });
  assert.match(asked[0].url, /^https:\/\/\w+\.supabase\.co\/functions\/v1\/voice\/speak$/);
  const headers = asked[0].init.headers as Record<string, string>;
  assert.deepEqual([headers.a, headers.authorization], ['b', 'Bearer me']);
});

test('each voice problem says what is wrong', async (t) => {
  t.mock.method(console, 'error', () => {});
  t.mock.method(supabase.auth, 'getSession', async () => ({ data: { session: { access_token: 'me' } }, error: null }));
  assert.match(await answer(reply('{}'), false), /offline/);
  assert.match(await answer(async () => { throw new TypeError('Failed to fetch'); }), /did not answer/);
  assert.match(await answer(reply('{"error":"sign_in"}', 401)), /Sign in with Google/);
  assert.match(await answer(reply('{"error":"limit"}', 429)), /tomorrow/);
  assert.match(await answer(reply('{"error":"not_yours"}', 403)), /another account/);
  assert.match(await answer(reply('{"error":"fish"}', 502)), /just now/);
  assert.match(await answer(reply('<!doctype html>')), /just now/);
});

test('without signing in nothing is sent', async (t) => {
  t.mock.method(console, 'error', () => {});
  const session = t.mock.method(supabase.auth, 'getSession', async () => ({ data: { session: null }, error: null as unknown }));
  assert.match(await answer(reply('{}')), /Sign in with Google/);
  session.mock.mockImplementation(async () => ({ data: { session: null }, error: { name: 'AuthRetryableFetchError' } }));
  assert.match(await answer(reply('{}')), /did not answer/);
  assert.equal(asked.length, 0);
});

test('a problem that is not known gets the plain message', () => {
  assert.equal(problemText(new Error('x is undefined'), 'Try again.'), 'Try again.');
  assert.equal(problemText(new Problem('You are offline.'), 'Try again.'), 'You are offline.');
});
