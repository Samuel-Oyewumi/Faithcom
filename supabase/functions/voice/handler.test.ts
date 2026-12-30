import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { handle } from './handler';

interface Call { url: string; init: RequestInit }
function stage(t: TestContext, answers: { allow?: unknown; allowStatus?: number; fish?: (() => Response)[] } = {}) {
  t.mock.method(console, 'error', () => {});
  const calls: Call[] = [];
  const fish = [...(answers.fish ?? [])];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    if (url.includes('/rpc/use_voice')) return Response.json(answers.allow ?? 'ok', { status: answers.allowStatus ?? 200 });
    return fish.shift()?.() ?? new Response('mp3');
  });
  const send = async (path: string, body: BodyInit, signedIn = true, fishKey = 'key') => {
    const headers: Record<string, string> = signedIn ? { authorization: 'Bearer person', apikey: 'public' } : {};
    const res = await handle(new Request(`https://x.supabase.co${path}`, { method: 'POST', body, headers }), { supabaseUrl: 'https://x.supabase.co', fishKey, model: 'm', pause: async () => {} });
    return { status: res.status, body: await res.json(), origin: res.headers.get('access-control-allow-origin') };
  };
  return { calls, send, toFish: () => calls.filter((c) => c.url.includes('fish.audio')) };
}
const verse = JSON.stringify({ voiceId: 'abcdef123456', text: ' [calm] I am. ' });
const recording = () => {
  const form = new FormData();
  form.append('audios', new File(['one'], 'a.wav', { type: 'audio/wav' }));
  form.append('audios', new File(['two'], 'b.wav', { type: 'audio/wav' }));
  return form;
};

test('speaks for someone who is signed in', async (t) => {
  const s = stage(t);
  const { status, body, origin } = await s.send('/voice/speak', verse);
  assert.deepEqual([status, body.audioBase64, origin], [200, `data:audio/mp3;base64,${btoa('mp3')}`, '*']);
  assert.equal((s.calls[0].init.headers as any).authorization, 'Bearer person');
  assert.deepEqual(JSON.parse(String(s.calls[0].init.body)), { p_kind: 'speak', p_letters: 12, p_voice: 'abcdef123456' });
  const fish = s.toFish()[0].init;
  assert.deepEqual([(fish.headers as any).authorization, (fish.headers as any).model], ['Bearer key', 'm']);
  assert.deepEqual(JSON.parse(String(fish.body)), { text: '[calm] I am.', reference_id: 'abcdef123456', format: 'mp3' });
});

test('Fish Audio is never asked unless the database agrees', async (t) => {
  const out = stage(t);
  assert.deepEqual((await out.send('/voice/speak', verse, false)).body, { error: 'sign_in' });
  assert.equal(out.calls.length, 0);
  for (const [allow, allowStatus, code, status] of [[{}, 401, 'sign_in', 401], ['limit', 200, 'limit', 429], ['busy', 200, 'busy', 429], ['not_yours', 200, 'not_yours', 403], [{}, 500, 'failed', 500]] as const) {
    const s = stage(t, { allow, allowStatus });
    const answer = await s.send('/voice/speak', verse);
    assert.deepEqual([answer.status, answer.body.error, s.toFish().length], [status, code, 0]);
  }
});

test('a busy Fish Audio is asked again, a refusal is not', async (t) => {
  const busy = stage(t, { fish: [() => new Response('', { status: 429 }), () => new Response('', { status: 503 })] });
  assert.equal((await busy.send('/voice/speak', verse)).status, 200);
  assert.equal(busy.toFish().length, 3);
  const refused = stage(t, { fish: [() => new Response('secret detail', { status: 402 })] });
  assert.deepEqual((await refused.send('/voice/speak', verse)).body, { error: 'fish' });
  assert.equal(refused.toFish().length, 1);
});

test('copies a voice privately, and only once', async (t) => {
  const s = stage(t, { fish: [() => Response.json({ _id: 'new-voice' })] });
  assert.deepEqual((await s.send('/voice/clone', recording())).body, { voice_id: 'new-voice' });
  const form = s.toFish()[0].init.body as FormData;
  assert.deepEqual([form.get('visibility'), form.getAll('voices').length], ['private', 2]);
  const failing = stage(t, { fish: [() => new Response('', { status: 500 })] });
  assert.equal((await failing.send('/voice/clone', recording())).status, 502);
  assert.equal(failing.toFish().length, 1);
});

test('nonsense is turned away before anything is counted', async (t) => {
  const s = stage(t);
  for (const body of ['', '{}', '{"text":"hi"}', '{"text":"  ","voiceId":"abcdef123456"}', '{"text":"hi","voiceId":"../../x"}']) {
    assert.equal((await s.send('/voice/speak', body)).status, 400);
  }
  assert.equal((await s.send('/voice/clone', new FormData())).status, 400);
  assert.equal((await s.send('/voice/other', verse)).status, 404);
  assert.deepEqual((await s.send('/voice/speak', verse, true, '')).body, { error: 'no_key' });
  assert.equal(s.calls.length, 0);
});
