import { useState } from 'react';
import { ScreenType } from '../types';

interface WelcomeScreenProps {
  onNavigate: (screen: ScreenType) => void;
}

export function WelcomeScreen({ onNavigate }: WelcomeScreenProps) {
  const [explained, setExplained] = useState(false);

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

        <button 
          onClick={() => onNavigate('signin')}
          className="w-full bg-brand-gold hover:bg-brand-gold-light text-black font-medium py-4 rounded-full transition-colors mb-6"
        >
          Get Started
        </button>

        {/* No real accounts yet, so say so rather than seem to sign in */}
        <button
          type="button"
          onClick={() => setExplained(true)}
          className="text-sm text-brand-text-muted hover:text-black dark:hover:text-white transition-colors">
          I already use FaithCom
        </button>
        {explained && (
          <p role="status" className="mt-4 text-sm text-slate-600 dark:text-brand-text-muted">
            FaithCom does not have accounts yet. Your voice and confessions stay on the phone or browser where you made them. To use this one, tap Get Started and record your voice here.
          </p>
        )}
      </div>
    </div>
  );
}
