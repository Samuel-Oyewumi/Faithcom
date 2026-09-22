import { Home, BookOpen, MessageCircle, Settings, Search } from 'lucide-react';
import { ScreenType } from '../types';

interface BottomNavProps {
  currentScreen: ScreenType;
  onNavigate: (screen: ScreenType) => void;
}

export function BottomNav({ currentScreen, onNavigate }: BottomNavProps) {
  // Hide bottom nav on certain screens
  if (currentScreen === 'welcome' || currentScreen === 'clone' || currentScreen === 'reading' || currentScreen === 'ambience') {
    return null;
  }

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-brand-light-surface dark:bg-brand-surface border-t border-slate-200 dark:border-slate-800 pb-safe pt-2 px-6 flex justify-between items-center z-50 shadow-[0_-10px_40px_rgba(0,0,0,0.05)] dark:shadow-[0_-10px_40px_rgba(0,0,0,0.5)]">
      <button 
        onClick={() => onNavigate('home')}
        className={`p-3 rounded-full transition-colors flex flex-col items-center justify-center gap-1 ${currentScreen === 'home' ? 'text-brand-gold bg-slate-100 dark:bg-slate-800/50' : 'text-brand-text-muted hover:text-brand-light-text dark:hover:text-white'}`}
      >
        <Home className="w-5 h-5" />
      </button>
      <button 
        onClick={() => onNavigate('reading')}
        className={`p-3 rounded-full transition-colors flex flex-col items-center justify-center gap-1 ${(currentScreen as string) === 'reading' ? 'text-brand-gold bg-slate-100 dark:bg-slate-800/50' : 'text-brand-text-muted hover:text-brand-light-text dark:hover:text-white'}`}
      >
        <BookOpen className="w-5 h-5" />
      </button>
      <button 
        onClick={() => onNavigate('search')}
        className={`p-3 rounded-full transition-colors flex flex-col items-center justify-center gap-1 ${currentScreen === 'search' ? 'text-brand-gold bg-slate-100 dark:bg-slate-800/50' : 'text-brand-text-muted hover:text-brand-light-text dark:hover:text-white'}`}
      >
        <Search className="w-5 h-5" />
      </button>
      <button 
        onClick={() => onNavigate('confessions')}
        className={`p-3 rounded-full transition-colors flex flex-col items-center justify-center gap-1 ${currentScreen === 'confessions' ? 'text-brand-amber bg-slate-100 dark:bg-slate-800/50' : 'text-brand-text-muted hover:text-brand-light-text dark:hover:text-white'}`}
      >
        <MessageCircle className="w-5 h-5" />
      </button>
      <button 
        onClick={() => onNavigate('settings')}
        className={`p-3 rounded-full transition-colors flex flex-col items-center justify-center gap-1 ${currentScreen === 'settings' ? 'text-brand-gold bg-slate-100 dark:bg-slate-800/50' : 'text-brand-text-muted hover:text-brand-light-text dark:hover:text-white'}`}
      >
        <Settings className="w-5 h-5" />
      </button>
    </div>
  );
}
