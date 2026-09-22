import { ChevronLeft, MoreVertical, CheckCircle2 } from 'lucide-react';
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
        <button className="text-brand-text-muted hover:text-brand-light-text dark:hover:text-white transition-colors">
          <MoreVertical className="w-5 h-5" />
        </button>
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
          A gentle invitation to continue the spiritual journey without limits. Immerse yourself in the Word without restrictions.
        </p>

        {/* Features Card */}
        <div className="w-full max-w-md bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800 p-6 rounded-3xl mb-10 space-y-6 shadow-sm dark:shadow-none">
          <div className="flex gap-4">
            <CheckCircle2 className="w-6 h-6 text-brand-text-muted flex-shrink-0" />
            <div>
              <h3 className="text-brand-light-text dark:text-white font-medium mb-1">Custom background music uploads</h3>
              <p className="text-brand-text-muted text-sm">Set your perfect atmosphere.</p>
            </div>
          </div>

          <div className="w-full h-[1px] bg-slate-200 dark:bg-slate-800/50"></div>

          <div className="flex gap-4">
            <CheckCircle2 className="w-6 h-6 text-brand-text-muted flex-shrink-0" />
            <div>
              <h3 className="text-brand-light-text dark:text-white font-medium mb-1">Unlimited voice generations</h3>
              <p className="text-brand-text-muted text-sm">Experience scriptures endlessly.</p>
            </div>
          </div>
          
          <div className="w-full h-[1px] bg-slate-200 dark:bg-slate-800/50"></div>

          <div className="flex gap-4">
            <CheckCircle2 className="w-6 h-6 text-brand-text-muted flex-shrink-0" />
            <div>
              <h3 className="text-brand-light-text dark:text-white font-medium mb-1">Faster voice generation</h3>
              <p className="text-brand-text-muted text-sm">Your requests are prioritized, so new passages and confessions are ready in seconds, not minutes.</p>
            </div>
          </div>
        </div>

        {/* Price */}
        <div className="text-center mb-8">
          <div className="flex items-end justify-center gap-1 mb-2">
            <span className="text-5xl font-serif text-brand-gold">$9.99</span>
            <span className="text-brand-light-text dark:text-white pb-1">/ month</span>
          </div>
          <p className="text-brand-text-muted text-sm">Cancel anytime</p>
        </div>

        <button className="w-full max-w-md bg-brand-gold hover:bg-brand-gold-light text-black font-medium py-4 rounded-full transition-colors mb-6">
          Continue My Journey
        </button>

        <button onClick={() => onNavigate('home')} className="text-brand-text-muted hover:text-brand-light-text dark:hover:text-white transition-colors font-medium">
          Maybe later
        </button>
      </main>
    </div>
  );
}
