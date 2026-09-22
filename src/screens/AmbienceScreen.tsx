import { ChevronLeft, MoreVertical, RotateCcw, RotateCw, Pause, Droplet, Church, Upload, Lock } from 'lucide-react';
import { ScreenType } from '../types';

interface AmbienceScreenProps {
  onNavigate: (screen: ScreenType) => void;
}

export function AmbienceScreen({ onNavigate }: AmbienceScreenProps) {
  return (
    <div className="min-h-screen bg-brand-light-bg dark:bg-brand-bg flex flex-col relative overflow-hidden">
      {/* Background glow to simulate ambience */}
      <div className="absolute inset-0 bg-brand-gold/5 dark:bg-brand-gold/5 opacity-50 blur-[100px] pointer-events-none"></div>

      {/* Header */}
      <header className="flex justify-between items-center p-6 relative z-10">
        <button onClick={() => onNavigate('reading')} className="text-brand-text-muted hover:text-brand-light-text dark:hover:text-white transition-colors">
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h1 className="text-xl font-serif text-brand-gold">Faithcom</h1>
        <button className="text-brand-text-muted hover:text-brand-light-text dark:hover:text-white transition-colors">
          <MoreVertical className="w-5 h-5" />
        </button>
      </header>

      <main className="flex-1 px-6 flex flex-col justify-center items-center relative z-10">
        <h2 className="text-4xl font-serif text-brand-light-text dark:text-white text-center leading-tight max-w-md">
          "Be still, and know that I am God."
        </h2>
      </main>

      {/* Bottom Controls */}
      <div className="w-full max-w-md mx-auto bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800 rounded-t-3xl pt-8 pb-12 px-6 relative z-10 shadow-[0_-10px_40px_rgba(0,0,0,0.05)] dark:shadow-[0_-10px_40px_rgba(0,0,0,0.5)]">
        {/* Play controls */}
        <div className="flex items-center justify-center gap-8 mb-10">
          <button className="text-brand-text-muted hover:text-brand-light-text dark:hover:text-white transition-colors relative">
            <RotateCcw className="w-6 h-6" />
            <span className="absolute inset-0 flex items-center justify-center text-[9px] font-bold mt-0.5">10</span>
          </button>
          
          <button className="w-20 h-20 bg-brand-gold rounded-full flex items-center justify-center hover:scale-105 transition-transform shadow-[0_0_20px_rgba(221,170,51,0.2)]">
            <Pause className="w-8 h-8 text-black fill-current" />
          </button>
          
          <button className="text-brand-text-muted hover:text-brand-light-text dark:hover:text-white transition-colors relative">
            <RotateCw className="w-6 h-6" />
            <span className="absolute inset-0 flex items-center justify-center text-[9px] font-bold mt-0.5">10</span>
          </button>
        </div>

        {/* Ambience Selector */}
        <p className="text-center text-brand-light-text dark:text-white font-medium mb-6">Background Ambience</p>
        
        <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide">
          {/* Active Option */}
          <button className="flex-shrink-0 w-32 h-32 bg-brand-light-surface dark:bg-brand-surface border border-brand-gold/50 rounded-2xl flex flex-col items-center justify-center gap-3 relative overflow-hidden group shadow-[0_0_15px_rgba(221,170,51,0.1)]">
            <div className="absolute inset-0 bg-brand-gold/5"></div>
            <Droplet className="w-8 h-8 text-brand-gold relative z-10" />
            <span className="text-brand-light-text dark:text-white font-medium text-sm relative z-10">Gentle Rain</span>
          </button>

          {/* Inactive Option */}
          <button className="flex-shrink-0 w-32 h-32 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col items-center justify-center gap-3 hover:bg-slate-100 dark:hover:bg-slate-800/50 transition-colors">
            <Church className="w-8 h-8 text-brand-text-muted" />
            <span className="text-brand-text-muted font-medium text-sm text-center">Ambient<br/>Worship</span>
          </button>

          {/* Inactive Option (partial) */}
          <button className="flex-shrink-0 w-32 h-32 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col items-center justify-center gap-3 hover:bg-slate-100 dark:hover:bg-slate-800/50 transition-colors">
            <span className="text-brand-text-muted font-medium text-sm">Forest</span>
          </button>
          
          {/* Upload Custom - Subscription Gated (Free Tier taps navigate) */}
          <button 
            onClick={() => onNavigate('subscription')}
            className="flex-shrink-0 w-32 h-32 bg-slate-50 dark:bg-slate-900/50 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl flex flex-col items-center justify-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800/50 transition-colors relative"
          >
            <div className="absolute top-2 right-2 flex items-center justify-center w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-800">
              <Lock className="w-3 h-3 text-brand-text-muted" />
            </div>
            <Upload className="w-6 h-6 text-brand-text-muted mb-1" />
            <span className="text-brand-text-muted font-medium text-xs text-center px-2">Upload<br/>your own</span>
            <span className="text-[9px] uppercase tracking-wider font-bold text-brand-amber">Premium</span>
          </button>
        </div>
      </div>
    </div>
  );
}
