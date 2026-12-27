import { ChevronLeft, Moon, Sun, Settings as SettingsIcon, UserCircle, Flame, MessageCircle, BookOpen, Edit2, Check, ChevronRight } from 'lucide-react';
import { ScreenType } from '../types';
import { useState, useEffect } from 'react';
import { getActivity } from '../lib/activity';
import { confessionHandoff, confessionName, getConfessions, getFavourites } from '../lib/confessionsStore';
import { categoryOf } from '../components/confessionUi';

interface ProfileScreenProps {
  onNavigate: (screen: ScreenType) => void;
}

export function ProfileScreen({ onNavigate }: ProfileScreenProps) {
  const [profileName, setProfileName] = useState('Friend');
  const [isEditingName, setIsEditingName] = useState(false);

  useEffect(() => {
    const savedName = localStorage.getItem('faithcom-profile-name') || localStorage.getItem('faithcom-user-name');
    if (savedName) setProfileName(savedName);
  }, []);

  const saveName = () => {
    localStorage.setItem('faithcom-profile-name', profileName);
    localStorage.setItem('faithcom-user-name', profileName);
    setIsEditingName(false);
  };

  const activity = getActivity();
  const confessions = getConfessions();
  const favourites = getFavourites().map((id) => confessions[id]).filter(Boolean);

  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains('dark'));

  const setTheme = (dark: boolean) => {
    if (isDark === dark) return;
    setIsDark(dark);
    if (dark) {
      document.documentElement.classList.add('dark');
      localStorage.theme = 'dark';
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.theme = 'light';
    }
  };

  return (
    <div className="min-h-screen bg-brand-light-bg dark:bg-brand-bg flex flex-col pb-24">
      {/* Header */}
      <header className="flex justify-between items-center p-6 border-b border-slate-200 dark:border-slate-800/50">
        <button onClick={() => onNavigate('home')} className="text-brand-text-muted hover:text-brand-light-text dark:hover:text-white transition-colors">
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h1 className="text-xl font-serif text-brand-gold">Profile</h1>
        <button onClick={() => onNavigate('settings')} className="text-brand-text-muted hover:text-brand-light-text dark:hover:text-white transition-colors">
          <SettingsIcon className="w-6 h-6" />
        </button>
      </header>

      <main className="flex-1 px-6 py-6 flex flex-col items-center">
        <div className="w-full max-w-md">
          {/* User Info */}
          <div className="flex flex-col items-center mb-8 text-center">
            <div className="w-24 h-24 rounded-full bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800 flex items-center justify-center mb-4">
              <UserCircle className="w-12 h-12 text-brand-text-muted" />
            </div>
            <div className="flex items-center gap-2 mb-1 justify-center relative w-full h-8">
              {isEditingName ? (
                <>
                  <input 
                    type="text" 
                    value={profileName} 
                    onChange={(e) => setProfileName(e.target.value)} 
                    onBlur={saveName}
                    onKeyDown={(e) => e.key === 'Enter' && saveName()}
                    autoFocus
                    className="bg-transparent border-b border-brand-gold text-center text-2xl font-serif text-brand-light-text dark:text-white focus:outline-none w-32" 
                  />
                  <button onClick={saveName} className="text-brand-gold hover:text-brand-gold-light">
                    <Check className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <>
                  <h2 onClick={() => setIsEditingName(true)} className="text-2xl font-serif text-brand-light-text dark:text-white cursor-pointer">{profileName}</h2>
                  <button onClick={() => setIsEditingName(true)} className="text-brand-text-muted hover:text-brand-gold transition-colors">
                    <Edit2 className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
            
            <button onClick={() => onNavigate('clone')} className="text-brand-gold text-sm font-medium hover:underline">
              Re-record my voice
            </button>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-3 gap-3 mb-8">
            <div className="bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800/50 rounded-2xl p-4 flex flex-col items-center justify-center shadow-sm">
              <Flame className="w-6 h-6 text-brand-gold mb-2" />
              <p className="text-2xl font-serif text-brand-light-text dark:text-white mb-1">{activity.streak}</p>
              <p className="text-[10px] tracking-wider uppercase text-brand-text-muted font-bold text-center">Day<br/>Streak</p>
            </div>
            <div className="bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800/50 rounded-2xl p-4 flex flex-col items-center justify-center shadow-sm">
              <MessageCircle className="w-6 h-6 text-brand-amber mb-2" />
              <p className="text-2xl font-serif text-brand-light-text dark:text-white mb-1">{activity.confessions}</p>
              <p className="text-[10px] tracking-wider uppercase text-brand-text-muted font-bold text-center">Confessions<br/>said</p>
            </div>
            <div className="bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800/50 rounded-2xl p-4 flex flex-col items-center justify-center shadow-sm">
              <BookOpen className="w-6 h-6 text-brand-gold mb-2" />
              <p className="text-2xl font-serif text-brand-light-text dark:text-white mb-1">{activity.verses}</p>
              <p className="text-[10px] tracking-wider uppercase text-brand-text-muted font-bold text-center">Verses<br/>heard</p>
            </div>
          </div>

          {/* Theme Toggle */}
          <div className="bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800/50 rounded-2xl p-4 flex items-center justify-between mb-8 shadow-sm">
            <div className="flex items-center gap-3">
              {isDark ? <Moon className="text-brand-gold w-5 h-5" /> : <Sun className="text-brand-gold w-5 h-5" />}
              <span className="text-brand-light-text dark:text-white font-medium text-sm">Appearance</span>
            </div>
            <div className="flex bg-slate-100 dark:bg-slate-800/50 rounded-full p-1 border border-slate-200 dark:border-slate-700">
              <button 
                onClick={() => setTheme(false)}
                className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all ${!isDark ? 'bg-white shadow-sm text-brand-light-text' : 'text-brand-text-muted'}`}
              >
                Light
              </button>
              <button 
                onClick={() => setTheme(true)}
                className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all ${isDark ? 'bg-slate-700 shadow-sm text-white' : 'text-brand-text-muted'}`}
              >
                Dark
              </button>
            </div>
          </div>

          {/* Favorites */}
          <p className="text-[10px] tracking-widest uppercase text-brand-text-muted font-bold mb-4 px-2">Favorites</p>
          {favourites.length === 0 ? (
            <p className="text-sm text-slate-600 dark:text-brand-text-muted px-2">Tap the heart on a confession to keep it here.</p>
          ) : (
            <div className="space-y-3">
              {favourites.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => { confessionHandoff.openId = c.id; onNavigate('confessions'); }}
                  className="w-full text-left bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800/50 rounded-xl p-4 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors shadow-sm"
                >
                  <span className="min-w-0">
                    <span className="block text-brand-light-text dark:text-white font-serif truncate">{confessionName(c)}</span>
                    <span className="block text-sm text-slate-600 dark:text-brand-text-muted">{categoryOf(c.category).label}</span>
                  </span>
                  <ChevronRight className="w-5 h-5 flex-shrink-0 text-brand-text-muted" />
                </button>
              ))}
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
