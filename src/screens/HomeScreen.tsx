import { Menu, UserCircle, Play, BookOpen, Volume2 } from 'lucide-react';
import { useState, useEffect } from 'react';
import { ScreenType } from '../types';
import { SignInCard } from '../components/AccountPanel';
import { getActivity } from '../lib/activity';
import { bibleProvider } from '../lib/bibleProvider';
import { getDailyVerse, getVerseText, readingHandoff, verseLabel } from '../lib/dailyVerse';

interface HomeScreenProps {
  onNavigate: (screen: ScreenType) => void;
}

export function HomeScreen({ onNavigate }: HomeScreenProps) {
  const [userName, setUserName] = useState("Friend");

  useEffect(() => {
    const name = localStorage.getItem('faithcom-user-name');
    if (name) setUserName(name);
  }, []);

  const { streak } = getActivity();

  const [dailyVerse] = useState(() => getDailyVerse());
  const [dailyText, setDailyText] = useState('');
  useEffect(() => {
    // Without a connection the card still shows which verse it is
    getVerseText(dailyVerse, bibleProvider).then(setDailyText).catch((e) => console.error(e));
  }, [dailyVerse]);

  // Dynamic greeting based on current time
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 18) return 'Good Afternoon';
    return 'Good Evening';
  };

  return (
    <div className="min-h-screen bg-brand-light-bg dark:bg-brand-bg pb-24">
      {/* Header */}
      <header className="flex justify-between items-center p-6">
        <button type="button" aria-label="Open menu" onClick={() => onNavigate('settings')} className="text-brand-gold p-2.5 -m-2.5 rounded-full active:bg-brand-gold/10 transition-colors"><Menu className="w-6 h-6" /></button>
        <h1 className="text-xl font-serif text-brand-gold">Faithcom</h1>
        <button type="button" aria-label="Open profile" onClick={() => onNavigate('profile')} className="text-brand-gold p-2.5 -m-2.5 rounded-full active:bg-brand-gold/10 transition-colors"><UserCircle className="w-6 h-6" /></button>
      </header>

      <main className="px-6 flex flex-col items-center">
        {/* Greeting */}
        <div className="text-center mt-6 mb-8">
          <p className="text-xs tracking-widest uppercase text-brand-text-muted mb-1 font-medium">
            {getGreeting()}, {userName}
          </p>
          {streak > 0 && <p className="text-sm text-brand-gold">{streak} day streak</p>}
        </div>

        <SignInCard />

        {/* Hero Passage */}
        <div className="text-center mb-10 w-full max-w-md relative">
          {/* Subtle radial glow behind the title */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 bg-brand-gold/5 blur-[80px] rounded-full pointer-events-none"></div>
          
          <h2 className="text-5xl font-serif text-brand-light-text dark:text-white mb-6 relative z-10">Psalm 23</h2>
          <p className="text-lg font-serif italic text-brand-text-muted mb-8 relative z-10">
            "The Lord is my shepherd; I shall not want..."
          </p>
          
          <button 
            onClick={() => onNavigate('reading')}
            className="w-16 h-16 bg-brand-gold rounded-full flex items-center justify-center mx-auto mb-4 hover:scale-105 transition-transform shadow-[0_0_20px_rgba(221,170,51,0.2)]"
          >
            <Play className="w-6 h-6 text-brand-light-surface dark:text-black ml-1 fill-current" />
          </button>
          <p className="text-brand-gold text-sm font-medium">Listen in your voice</p>
        </div>

        {/* Cards */}
        <div className="w-full max-w-md space-y-4">
          <button
            type="button"
            onClick={() => { readingHandoff.verse = dailyVerse; onNavigate('reading'); }}
            className="w-full text-left bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800/50 p-5 rounded-2xl flex flex-col gap-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors shadow-sm dark:shadow-none"
          >
            <BookOpen className="text-brand-gold w-5 h-5" />
            <div>
              <h3 className="text-brand-light-text dark:text-white font-medium text-base mb-1">Daily Verse</h3>
              {dailyText && <p className="text-brand-light-text dark:text-brand-text font-serif text-lg leading-snug mb-2">{dailyText}</p>}
              <p className="text-slate-600 dark:text-brand-text-muted text-sm">{verseLabel(dailyVerse)}</p>
            </div>
          </button>

          <div 
            onClick={() => onNavigate('confessions')}
            className="bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800/50 p-5 rounded-2xl flex flex-col gap-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors shadow-sm dark:shadow-none"
          >
            <Volume2 className="text-brand-amber w-5 h-5" />
            <div>
              <h3 className="text-brand-light-text dark:text-white font-medium text-base mb-1">Confessions</h3>
              <p className="text-brand-text-muted text-sm">Speak truth over anxiety</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
