// The voice server. It holds the Fish Audio key, so that the app never has to, and lets in only people
// who are signed in and within the daily limits (public.use_voice in supabase/voice.sql).
import { Buffer } from 'node:buffer';

export interface Settings {
  supabaseUrl: string;
  fishKey: string;
  model: string;
  /** Waiting between tries; tests make it instant. */
  pause?: (ms: number) => Promise<void>;
}

const MAX_UPLOAD = 25 * 1024 * 1024;
const TRIES = 4;
const cors = {
  'Access-Control-Allow-Origin': '*', // the sign-in is what protects this, not where the page came from
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });

/** Why something was refused, in words the app knows (src/lib/api.ts). */
class Refused extends Error {
  constructor(public code: string, public status: number) {
    super(code);
  }
}

/** Asks the database, as this person, whether they may. The database checks their sign-in. */
async function allow(req: Request, s: Settings, kind: 'speak' | 'clone', letters: number, voice: string | null) {
  const authorization = req.headers.get('authorization');
  const apikey = req.headers.get('apikey');
  if (!authorization || !apikey) throw new Refused('sign_in', 401);
  const res = await fetch(`${s.supabaseUrl}/rest/v1/rpc/use_voice`, {
    method: 'POST',
    headers: { authorization, apikey, 'content-type': 'application/json' },
    body: JSON.stringify({ p_kind: kind, p_letters: letters, p_voice: voice }),
    signal: AbortSignal.timeout(15_000),
  });
  if (res.status === 401 || res.status === 403) throw new Refused('sign_in', 401);
  if (!res.ok) throw new Error(`use_voice answered ${res.status}: ${await res.text()}`);
  const answer = await res.json();
  if (answer !== 'ok') throw new Refused(String(answer), answer === 'not_yours' ? 403 : answer === 'too_long' ? 400 : 429);
}

/** Fish Audio takes only a few requests at once, so a busy moment is waited out. */
async function askFish(path: string, s: Settings, make: () => RequestInit, tries: number): Promise<Response> {
  const pause = s.pause ?? ((ms: number) => new Promise<void>((done) => setTimeout(done, ms)));
  for (let attempt = 1; ; attempt++) {
    let problem: string;
    try {
      const init = make();
      const res = await fetch(`https://api.fish.audio${path}`, {
        ...init,
        headers: { ...init.headers, authorization: `Bearer ${s.fishKey}` },
        signal: AbortSignal.timeout(tries > 1 ? 30_000 : 120_000), // all tries must end before Supabase's 150 seconds
      });
      if (res.ok) return res;
      problem = `${res.status} ${(await res.text()).slice(0, 300)}`;
      if (res.status !== 429 && res.status < 500) attempt = tries; // asking again will not help
    } catch (e) {
      problem = String(e);
    }
    console.error(`Fish Audio ${path}, try ${attempt}: ${problem}`);
    if (attempt >= tries) throw new Refused('fish', 502);
    await pause(1000 * 2 ** (attempt - 1) + Math.random() * 500);
  }
}

async function speak(req: Request, s: Settings) {
  const body = await req.json().catch(() => null);
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  const voice = body?.voiceId;
  if (!text || typeof voice !== 'string' || !/^[\w-]{8,64}$/.test(voice)) throw new Refused('bad_request', 400);
  await allow(req, s, 'speak', text.length, voice);
  const res = await askFish('/v1/tts', s, () => ({
    method: 'POST',
    headers: { 'content-type': 'application/json', model: s.model },
    body: JSON.stringify({ text, reference_id: voice, format: 'mp3' }),
  }), TRIES);
  return reply({ audioBase64: `data:audio/mp3;base64,${Buffer.from(await res.arrayBuffer()).toString('base64')}` });
}

async function clone(req: Request, s: Settings) {
  if (Number(req.headers.get('content-length')) > MAX_UPLOAD) throw new Refused('too_long', 400);
  const sent = await req.formData().catch(() => null);
  const files = (sent?.getAll('audios') ?? []).filter((f): f is File => typeof f !== 'string' && f.size > 0);
  if (!files.length || files.length > 5) throw new Refused('bad_request', 400);
  if (files.reduce((total, f) => total + f.size, 0) > MAX_UPLOAD) throw new Refused('too_long', 400);
  await allow(req, s, 'clone', 0, null);
  // Tried once: a second try after a lost answer could leave two copies of someone's voice
  const res = await askFish('/model', s, () => {
    const form = new FormData();
    form.append('type', 'tts');
    form.append('train_mode', 'fast');
    form.append('visibility', 'private');
    form.append('title', 'Faithcom User Voice Clone (Fish)');
    form.append('description', 'User voice clone for Faithcom reading');
    files.forEach((f, i) => form.append('voices', f, f.name || `voice_sample_${i}.wav`));
    return { method: 'POST', body: form };
  }, 1);
  const { _id } = await res.json();
  if (!_id) throw new Refused('fish', 502);
  return reply({ voice_id: _id });
}

export async function handle(req: Request, s: Settings): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  try {
    if (req.method !== 'POST') throw new Refused('bad_request', 405);
    if (!s.fishKey) throw new Refused('no_key', 503);
    const { pathname } = new URL(req.url);
    if (pathname.endsWith('/voice/speak')) return await speak(req, s);
    if (pathname.endsWith('/voice/clone')) return await clone(req, s);
    throw new Refused('bad_request', 404);
  } catch (e) {
    if (e instanceof Refused) return reply({ error: e.code }, e.status);
    console.error(e);
    return reply({ error: 'failed' }, 500);
  }
}
