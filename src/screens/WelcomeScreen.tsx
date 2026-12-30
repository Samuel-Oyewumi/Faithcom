import { GoogleButton } from '../components/AccountPanel';
import { useAccount } from '../lib/account';
import { ScreenType } from '../types';

interface WelcomeScreenProps {
  onNavigate: (screen: ScreenType) => void;
}

export function WelcomeScreen({ onNavigate }: WelcomeScreenProps) {
  const { busy } = useAccount();

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-brand-light-bg dark:bg-brand-bg relative overflow-hidden">
      {/* Background Star/Dust effect representation */}
      <div className="absolute inset-0 opacity-10 dark:opacity-20 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-slate-400 dark:from-slate-800 via-brand-light-bg dark:via-brand-bg to-brand-light-bg dark:to-brand-bg pointer-events-none"></div>

      <div className="relative z-10 max-w-sm w-full flex flex-col items-center text-center">
        <div className="flex items-center justify-center font-serif text-5xl mb-12">
          <span className="text-brand-gold">Faith</span>
          <div className="w-[1px] h-10 bg-brand-light-text dark:bg-brand-text mx-2 opacity-30"></div>
          <span className="text-brand-amber">com</span>
        </div>

        <GoogleButton />
        <p className="mt-3 mb-6 text-sm text-slate-600 dark:text-brand-text-muted">
          Keeps your voice and confessions safe, and brings them back on a new phone.
        </p>

        <button
          type="button"
          disabled={busy}
          onClick={() => onNavigate('signin')}
          className="min-h-11 px-4 text-sm font-medium text-brand-light-text dark:text-white hover:underline disabled:opacity-60"
        >
          Continue without an account
        </button>
      </div>
    </div>
  );
}
