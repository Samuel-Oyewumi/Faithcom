import { Capacitor } from '@capacitor/core';
import { supabase, SUPABASE_KEY, SUPABASE_URL } from './supabase';

/** True inside the phone app, false in a browser. */
export const isApp = Capacitor.isNativePlatform();

// The Fish Audio voice server runs at Supabase (supabase/functions/voice). Recordings already saved on
// phones are filed under the old addresses, so the app keeps using those as names.
const HOSTED: Record<string, string> = {
  '/api/voice/generate-fish': 'speak',
  '/api/voice/clone-fish': 'clone',
};
export const isHosted = (path: string) => path in HOSTED;

/** A problem whose message is written for the listener. */
export class Problem extends Error {}

/** What to tell the listener: the exact problem when it is known. */
export const problemText = (e: unknown, otherwise: string) => (e instanceof Problem ? e.message : otherwise);

const NO_ANSWER = 'The voice server did not answer. Check your internet connection and try again.';
const SIGN_IN = 'Sign in with Google to use your voice. Open Settings, then Sign in with Google.';
// What supabase/functions/voice/handler.ts may say
const REASONS: Record<string, string> = {
  sign_in: SIGN_IN,
  limit: 'You have made as many new recordings as one day allows. More can be made tomorrow. Everything already saved still plays.',
  busy: 'FaithCom has made as many new recordings as it can today. Please try again tomorrow. Everything already saved still plays.',
  not_yours: 'This voice belongs to another account. Sign in with that account, or record your voice again in Settings.',
  too_long: 'This is too long to read in one go. Please make it shorter.',
  no_key: 'The voice server is not ready yet. Please try again later.',
};

async function signedIn(): Promise<Record<string, string>> {
  const { data, error } = await supabase.auth.getSession();
  if (data.session) return { apikey: SUPABASE_KEY, authorization: `Bearer ${data.session.access_token}` };
  if (error) console.error(error);
  throw new Problem(error?.name === 'AuthRetryableFetchError' ? NO_ANSWER : SIGN_IN);
}

/** Ask the voice server for something. Whatever goes wrong becomes a Problem that says what to do. */
export async function askVoiceServer(path: string, init: RequestInit): Promise<any> {
  if (!navigator.onLine) throw new Problem('You are offline. Connect to the internet and try again. Chapters you saved still play.');
  let res: Response;
  if (isHosted(path)) {
    const headers = { ...(init.headers as Record<string, string>), ...(await signedIn()) };
    [path, init] = [`${SUPABASE_URL}/functions/v1/voice/${HOSTED[path]}`, { ...init, headers }];
  }
  try {
    res = await fetch(path, init);
  } catch (e) {
    console.error(e);
    throw new Problem(NO_ANSWER);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    console.error('Voice server:', res.status, data);
    throw new Problem(REASONS[data?.error] ?? 'Your voice could not be made just now. Wait a moment and try again.');
  }
  return data;
}
