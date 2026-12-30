// Google sign-in, and keeping a person's things in their account (Supabase). Optional: without an
// account everything stays on the device, as before.
import { useSyncExternalStore } from 'react';
import { App as PhoneApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { createClient, type User } from '@supabase/supabase-js';
import { isApp, Problem, problemText } from './api';
import { merge, removeSnapshot, same, takeSnapshot, writeSnapshot, type Snapshot } from './accountData';

// Both are public by design. What keeps people's things apart is the rules in supabase/setup.sql.
const supabase = createClient('https://rdhwyrozvhgocgwfatpf.supabase.co', 'sb_publishable_Ip7mjzJ6yYOlCmz6QADGWw_V0k1i3kK', {
  auth: { flowType: 'pkce', detectSessionInUrl: false, storageKey: 'faithcom-auth' },
});

/** Also in AndroidManifest.xml and in Supabase's list of redirect addresses. */
const APP_RETURN = 'com.faithcom.app://auth';
const ACCOUNT_KEY = 'faithcom-account';
const USED_CODE_KEY = 'faithcom-used-code';
const CHECK_EVERY_MS = 30_000;

export interface Account {
  id: string;
  email: string;
  /** What this device held when it was last saved. */
  saved: Snapshot;
  savedAt: number;
  /** Google has to be asked again before anything more can be saved. */
  ended?: boolean;
}

interface State {
  account: Account | null;
  /** Coming back from Google and fetching what the account holds. */
  busy: boolean;
  problem: string | null;
}

function readAccount(): Account | null {
  try {
    return JSON.parse(localStorage.getItem(ACCOUNT_KEY) ?? 'null');
  } catch {
    return null;
  }
}

let state: State = { account: null, busy: false, problem: null };
const listeners = new Set<() => void>();
function show(change: Partial<State>) {
  state = { ...state, ...change };
  listeners.forEach((l) => l());
}
function keepAccount(account: Account | null) {
  if (account) localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
  else localStorage.removeItem(ACCOUNT_KEY);
  show({ account });
}

export const useAccount = () =>
  useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => state);
export const dismissProblem = () => show({ problem: null });

// ---------- Saving and restoring ----------

interface Hooks {
  /** False while a page is open that would not notice its things changing underneath it. */
  canRestore: () => boolean;
  onRestored: () => void;
  onSignedIn: () => void;
}
let hooks: Hooks = { canRestore: () => false, onRestored: () => {}, onSignedIn: () => {} };

/** Joins this device's things with the account's and saves the result. */
async function saveNow(user: Pick<User, 'id' | 'email'>, before: Snapshot | null, canRestore: () => boolean): Promise<void> {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const { data: row, error } = await supabase.from('saved_data').select('data, version').eq('user_id', user.id).maybeSingle();
    if (error) throw error;
    const here = takeSnapshot();
    const merged = merge(before, here, row?.data ?? null);

    if (!row || !same(merged, row.data)) {
      // Only if no other phone saved in between; otherwise start again from what it saved
      const { data: written, error: refused } = row
        ? await supabase.from('saved_data').update({ data: merged, version: row.version + 1 }).eq('user_id', user.id).eq('version', row.version).select('version')
        : await supabase.from('saved_data').insert({ user_id: user.id, data: merged }).select('version');
      if (refused && refused.code !== '23505') throw refused;
      if (!written?.length) continue;
    }

    // When the page cannot take changes now, remembering what is really here lets the next save tell them apart
    const restore = canRestore() && same(takeSnapshot(), here);
    const changed = restore && writeSnapshot(merged);
    keepAccount({ id: user.id, email: user.email ?? '', saved: restore ? takeSnapshot() : { ...before, ...here }, savedAt: Date.now() });
    if (changed) {
      document.documentElement.classList.toggle('dark', localStorage.getItem('theme') !== 'light');
      hooks.onRestored();
    }
    return;
  }
  throw new Error('Another device kept saving at the same moment');
}

let line: Promise<unknown> = Promise.resolve();
/** One at a time, so that two saves never work from the same starting point. */
function inTurn<T>(job: () => Promise<T>): Promise<T> {
  const mine = line.then(job);
  line = mine.catch(() => {});
  return mine;
}

/** False when nobody is signed in at the moment. */
const save = (canRestore: () => boolean) => inTurn(async () => {
  const account = state.account;
  if (!account || account.ended) return false;
  const { data } = await supabase.auth.getSession();
  if (data.session?.user.id !== account.id) return false;
  await saveNow(data.session.user, account.saved, canRestore);
  return true;
});

const saveQuietly = () => {
  if (navigator.onLine) save(() => hooks.canRestore()).catch((e) => console.error('Could not save to the account; will try again', e));
};
const hasChanges = () => !!state.account && !same({ ...state.account.saved, ...takeSnapshot() }, state.account.saved);

// ---------- Signing in and out ----------

/** Opens Google's page. In the phone app that has to be the real browser: Google refuses anything else. */
export async function signInWithGoogle() {
  show({ problem: null });
  try {
    if (!navigator.onLine) throw new Problem('You are offline. Connect to the internet to sign in.');
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: isApp ? APP_RETURN : `${location.origin}/`, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
    });
    if (error) throw error;
    if (isApp) await Browser.open({ url: data.url });
    else location.assign(data.url);
  } catch (e) {
    console.error(e);
    show({ problem: problemText(e, 'Google sign-in could not be opened. Please try again.') });
  }
}

/** Google sent the person back, with a code or with a reason why not. */
async function finishSignIn(address: string) {
  const answer = new URL(address).searchParams;
  const code = answer.get('code');
  if (answer.get('error') === 'access_denied') return; // they changed their mind
  if (code && sessionStorage.getItem(USED_CODE_KEY) === code) return; // Android gives the same address again
  if (code) sessionStorage.setItem(USED_CODE_KEY, code);

  show({ busy: true, problem: null });
  try {
    if (!code) throw new Error(answer.get('error_description') ?? 'No code came back');
    await inTurn(async () => {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) throw error;
      const { user } = data;
      const known = state.account;
      try {
        if (known && known.id !== user.id && known.email !== user.email) {
          throw new Problem(`This device still holds things from ${known.email}. Sign in with that account and sign out first, or delete everything on this device in Settings.`);
        }
        await saveNow(user, known?.id === user.id ? known.saved : null, () => true);
      } catch (e) {
        // Half signed in would look like an empty account, so go back to signed out
        await signOutHere();
        throw e;
      }
      if (!localStorage.getItem('faithcom-user-name')) {
        const { given_name, full_name } = user.user_metadata;
        localStorage.setItem('faithcom-user-name', String(given_name || full_name || '').trim().split(/\s+/)[0] || 'Friend');
      }
    });
    show({ busy: false });
    hooks.onSignedIn();
  } catch (e) {
    console.error('Sign-in did not finish', e);
    show({ busy: false, problem: problemText(e, 'Signing in did not finish, and nothing on this device was changed. Please try again.') });
  }
}

let leaving = false;
async function signOutHere() {
  leaving = true;
  try {
    await supabase.auth.signOut({ scope: 'local' });
  } finally {
    leaving = false;
  }
}

/** Saves the last changes, then takes the person's things off this device. */
export async function signOut() {
  let saved = false;
  try {
    saved = await save(() => false);
  } catch (e) {
    console.error(e);
  }
  if (!saved) throw new Problem('Your latest changes could not be saved to your account, so you are still signed in. Check your internet connection and try again.');
  await signOutHere();
  removeSnapshot();
  keepAccount(null);
}

/** Deletes the account and what it holds. What is on this device stays. */
export async function deleteAccount() {
  await inTurn(async () => {
    const { error } = await supabase.rpc('delete_my_account');
    if (error) {
      console.error(error);
      throw new Problem('Your account could not be deleted. Check your internet connection and try again.');
    }
    await signOutHere();
    keepAccount(null);
  });
}

/** Before everything on this device is deleted. The account keeps its copy. */
export async function forgetAccountHere() {
  await inTurn(async () => {
    await signOutHere();
    keepAccount(null);
  });
}

let started = false;
/** Call once when the app opens. */
export function startAccount(with_: Hooks) {
  hooks = with_;
  if (started) return;
  started = true;
  show({ account: readAccount() });

  supabase.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT' && !leaving && state.account) keepAccount({ ...state.account, ended: true });
  });

  if (isApp) {
    const back = (url?: string) => { if (url?.startsWith(APP_RETURN)) void finishSignIn(url); };
    void PhoneApp.addListener('appUrlOpen', ({ url }) => back(url));
    void PhoneApp.getLaunchUrl().then((launch) => back(launch?.url)); // Android closed the app while Google was open
  } else if (/[?&](code|error)=/.test(location.search)) {
    const address = location.href;
    history.replaceState(null, '', location.pathname);
    void finishSignIn(address);
  }

  saveQuietly();
  setInterval(() => { if (hasChanges()) saveQuietly(); }, CHECK_EVERY_MS);
  window.addEventListener('online', saveQuietly);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' || hasChanges()) saveQuietly(); });
}
