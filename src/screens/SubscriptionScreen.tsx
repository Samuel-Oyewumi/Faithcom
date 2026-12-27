import { ChevronLeft, CheckCircle2 } from 'lucide-react';
import { ScreenType } from '../types';

interface SubscriptionScreenProps {
  onNavigate: (screen: ScreenType) => void;
}

export function SubscriptionScreen({ onNavigate }: SubscriptionScreenProps) {
  return (
    <div className="min-h-screen bg-brand-light-bg dark:bg-brand-bg flex flex-col pb-24">
      {/* Header */}
      <header className="flex justify-between items-center p-6">
        <button onClick={() => onNavigate('home')} className="text-brand-text-muted hover:text-brand-light-text dark:hover:text-white transition-colors">
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h1 className="text-xl font-serif text-brand-gold">Faithcom</h1>
        <div className="w-6 h-6"></div>
      </header>

      <main className="flex-1 px-6 flex flex-col items-center">
        {/* Decorative Image/Orb */}
        <div className="w-48 h-48 rounded-full overflow-hidden mt-6 mb-10 border border-brand-indigo/30 relative shadow-[0_0_50px_rgba(74,78,140,0.3)]">
          {/* We'll use a CSS gradient as a placeholder for the cathedral image */}
          <div className="absolute inset-0 bg-gradient-to-br from-brand-indigo via-brand-indigo/60 to-brand-light-bg dark:to-brand-bg flex items-center justify-center">
            <div className="w-full h-full opacity-30 bg-[radial-gradient(circle_at_top,_var(--tw-gradient-stops))] from-white via-transparent to-transparent"></div>
          </div>
        </div>

        <h2 className="text-4xl font-serif text-brand-light-text dark:text-white text-center leading-tight mb-4">
          Ready to hear more<br />in your voice?
        </h2>
        
        <p className="text-brand-text-muted text-center text-lg font-serif mb-10 max-w-sm leading-relaxed">
          A gentle invitation to continue the spiritual journey, with a new chapter in your own voice each day.
        </p>

        {/* Features Card */}
        <div className="w-full max-w-md bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800 p-6 rounded-3xl mb-10 space-y-6 shadow-sm dark:shadow-none">
          <div className="flex gap-4">
            <CheckCircle2 className="w-6 h-6 text-brand-text-muted flex-shrink-0" />
            <div>
              <h3 className="text-brand-light-text dark:text-white font-medium mb-1">More of your own background sounds</h3>
              <p className="text-brand-text-muted text-sm">Your first 3 uploads are free. With Pro, keep adding.</p>
            </div>
          </div>

          <div className="w-full h-[1px] bg-slate-200 dark:bg-slate-800/50"></div>

          <div className="flex gap-4">
            <CheckCircle2 className="w-6 h-6 text-brand-text-muted flex-shrink-0" />
            <div>
              <h3 className="text-brand-light-text dark:text-white font-medium mb-1">30 new chapters a month</h3>
              <p className="text-brand-text-muted text-sm">A new chapter in your voice every day. Listen again as often as you like.</p>
            </div>
          </div>
          
          <div className="w-full h-[1px] bg-slate-200 dark:bg-slate-800/50"></div>

          <div className="flex gap-4">
            <CheckCircle2 className="w-6 h-6 text-brand-text-muted flex-shrink-0" />
            <div>
              <h3 className="text-brand-light-text dark:text-white font-medium mb-1">Download as MP3</h3>
              <p className="text-brand-text-muted text-sm">Keep chapters and confessions as files, in your voice with your sounds.</p>
            </div>
          </div>
        </div>

        {/* Price */}
        <div className="text-center mb-8">
          <div className="flex items-end justify-center gap-1 mb-2">
            <span className="text-5xl font-serif text-brand-gold">$4.99</span>
            <span className="text-brand-light-text dark:text-white pb-1">/ month</span>
          </div>
          <p className="text-brand-text-muted text-sm">Cancel anytime</p>
        </div>

        {/* Payments are not connected yet */}
        <p className="w-full max-w-md text-center border border-brand-gold/40 text-brand-light-text dark:text-white font-medium py-4 rounded-full mb-6">Coming soon</p>

        <button onClick={() => onNavigate('home')} className="text-brand-text-muted hover:text-brand-light-text dark:hover:text-white transition-colors font-medium">
          Maybe later
        </button>
      </main>
    </div>
  );
}
