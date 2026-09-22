import React, { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { ScreenType } from '../types';

interface SignInScreenProps {
  onNavigate: (screen: ScreenType) => void;
}

export function SignInScreen({ onNavigate }: SignInScreenProps) {
  const [name, setName] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim()) {
      localStorage.setItem('faithcom-user-name', name.trim());
      onNavigate('clone');
    }
  };

  return (
    <div className="min-h-screen bg-brand-light-bg dark:bg-brand-bg flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Background Ambience */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] right-[-10%] w-[50%] h-[50%] bg-brand-gold/10 blur-[100px] rounded-full"></div>
        <div className="absolute bottom-[-10%] left-[-10%] w-[50%] h-[50%] bg-brand-gold/10 blur-[100px] rounded-full"></div>
      </div>

      <div className="w-full max-w-sm z-10">
        <h1 className="text-3xl font-serif text-brand-light-text dark:text-white text-center mb-2">Welcome</h1>
        <p className="text-brand-text-muted text-center mb-10 text-sm">What should we call you?</p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            className="w-full bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-4 text-center text-lg text-brand-light-text dark:text-white focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold/50 transition-all placeholder:text-slate-400 dark:placeholder:text-slate-600"
            autoFocus
          />

          <button
            type="submit"
            disabled={!name.trim()}
            className="w-full bg-brand-gold hover:bg-brand-gold-light text-black font-medium py-4 rounded-full transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:hover:bg-brand-gold"
          >
            Continue <ChevronRight className="w-5 h-5" />
          </button>
        </form>
      </div>
    </div>
  );
}
