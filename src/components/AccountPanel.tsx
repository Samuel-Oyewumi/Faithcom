import { useState, type ReactNode } from 'react';
import { Loader2, X } from 'lucide-react';
import { deleteAccount, dismissProblem, signInWithGoogle, signOut, useAccount } from '../lib/account';
import { problemText } from '../lib/api';

/** Google asks for its own colours and logo on this button. */
export function GoogleButton() {
  const { busy } = useAccount();
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void signInWithGoogle()}
      className="w-full min-h-14 px-4 rounded-full bg-white border border-[#747775] text-[#1F1F1F] font-medium flex items-center justify-center gap-3 hover:bg-slate-50 transition-colors disabled:opacity-60"
    >
      {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : (
        <svg viewBox="0 0 48 48" className="w-5 h-5" aria-hidden="true">
          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
          <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
        </svg>
      )}
      {busy ? 'Signing you in…' : 'Continue with Google'}
    </button>
  );
}

/** Shows the page only to someone who is signed in, and asks everyone else to. */
export function NeedsAccount({ onNotNow, children }: { onNotNow: () => void; children: ReactNode }) {
  const { account } = useAccount();
  if (account && !account.ended) return <>{children}</>;
  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
      <div className="w-full max-w-sm">
        <h1 className="text-3xl font-serif text-brand-light-text dark:text-white mb-3">Sign in to use your voice</h1>
        <p className="mb-8 text-slate-600 dark:text-brand-text-muted">Your voice is kept in your account, so that only you can use it and it comes with you to a new phone.</p>
        <GoogleButton />
        <button type="button" onClick={onNotNow} className="mt-4 min-h-11 px-4 text-sm font-medium text-brand-light-text dark:text-white hover:underline">Not now</button>
      </div>
    </main>
  );
}

const NOT_NOW_KEY = 'faithcom-sign-in-later';

/** On Home, for people who used FaithCom before it had accounts. */
export function SignInCard() {
  const { account } = useAccount();
  const [later, setLater] = useState(() => localStorage.getItem(NOT_NOW_KEY) !== null);
  if (account ? !account.ended : later) return null;
  return (
    <section className="w-full max-w-md mb-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-brand-light-surface dark:bg-brand-surface p-5 text-center">
      <p className="mb-4 text-sm text-brand-light-text dark:text-white">{account ? 'Please sign in again so that your things keep being saved.' : 'Sign in to make new recordings, and to keep your voice and confessions safe.'}</p>
      <GoogleButton />
      {!account && <button type="button" onClick={() => { localStorage.setItem(NOT_NOW_KEY, '1'); setLater(true); }} className="mt-2 min-h-11 px-4 text-sm font-medium text-slate-600 dark:text-brand-text-muted hover:underline">Not now</button>}
    </section>
  );
}

/** What went wrong with signing in, on whichever page the person comes back to. */
export function AccountNotice() {
  const { problem } = useAccount();
  if (!problem) return null;
  return (
    <div role="alert" className="fixed top-0 inset-x-0 z-[70] p-4 pt-[calc(1rem+env(safe-area-inset-top))] flex justify-center">
      <div className="w-full max-w-md flex items-start gap-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-brand-light-surface dark:bg-brand-surface shadow-lg p-4 text-sm text-brand-light-text dark:text-white">
        <p className="flex-1">{problem}</p>
        <button type="button" aria-label="Close" onClick={dismissProblem} className="w-11 h-11 -m-3 flex items-center justify-center text-slate-600 dark:text-brand-text-muted"><X className="w-5 h-5" /></button>
      </div>
    </div>
  );
}

const savedWhen = (at: number) =>
  new Date(at).toLocaleString(undefined, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

const plain = 'w-full min-h-12 rounded-xl border text-sm font-medium disabled:opacity-60';
const quiet = `${plain} border-slate-300 dark:border-slate-700 text-brand-light-text dark:text-white`;
const danger = `${plain} border-red-700/40 dark:border-red-400/40 text-red-700 dark:text-red-400`;

const QUESTIONS = {
  out: {
    ask: 'Your name, confessions, notes and voice will be saved to your account and taken off this device. Your search history here is deleted. Saved recordings and your own sounds stay here.',
    yes: 'Sign out',
  },
  delete: {
    ask: 'This deletes your FaithCom account and everything saved in it, and cannot be undone. What is on this device stays here. The voice kept at Fish Audio is not deleted.',
    yes: 'Delete my account',
  },
};

/** The Account panel in Settings. */
export function AccountPanel() {
  const { account } = useAccount();
  const [asking, setAsking] = useState<keyof typeof QUESTIONS | null>(null);
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState('');
  const text = 'text-sm leading-relaxed text-slate-700 dark:text-slate-300';

  if (!account) {
    return (
      <div className="space-y-4">
        <p className={text}>Sign in to keep your name, confessions, notes, settings and voice safe, and to have them on a new phone. Saved recordings and your own sounds stay on this device.</p>
        <GoogleButton />
      </div>
    );
  }

  const confirmed = async () => {
    setWorking(true);
    setFailed('');
    try {
      await (asking === 'out' ? signOut() : deleteAccount());
      location.reload();
    } catch (e) {
      console.error(e);
      setFailed(problemText(e, 'That did not work. Please try again.'));
      setWorking(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className={text}>
        <p className="font-medium text-brand-light-text dark:text-white break-words">{account.email}</p>
        <p>{account.ended ? 'You need to sign in again before anything more is saved.' : `Last saved ${savedWhen(account.savedAt)}`}</p>
      </div>
      {asking ? (
        <>
          <p className={text}>{QUESTIONS[asking].ask}</p>
          {failed && <p role="alert" className="text-sm text-red-700 dark:text-red-400">{failed}</p>}
          <div className="flex gap-3">
            <button type="button" disabled={working} onClick={() => { setAsking(null); setFailed(''); }} className={quiet}>Cancel</button>
            <button type="button" disabled={working} onClick={confirmed} className={asking === 'delete' ? danger : quiet}>{working ? 'One moment…' : QUESTIONS[asking].yes}</button>
          </div>
        </>
      ) : account.ended ? <GoogleButton /> : (
        <>
          <button type="button" onClick={() => setAsking('out')} className={quiet}>Sign out</button>
          <button type="button" onClick={() => setAsking('delete')} className={danger}>Delete my account</button>
        </>
      )}
    </div>
  );
}
