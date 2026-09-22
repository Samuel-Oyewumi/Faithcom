import { ChevronLeft, Moon, Sun, Settings as SettingsIcon, Crown, UserCircle, Flame, MessageCircle, BookOpen, Edit2, Check } from 'lucide-react';
import { ScreenType } from '../types';
import { useState, useEffect } from 'react';

interface ProfileScreenProps {
  onNavigate: (screen: ScreenType) => void;
}

export function ProfileScreen({ onNavigate }: ProfileScreenProps) {
  const [profileName, setProfileName] = useState('Samuel');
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

          {/* Subscription Badge */}
          <div className="bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800/50 rounded-2xl p-4 flex items-center justify-between mb-8 shadow-sm">
            <div className="flex items-center gap-3">
              <Crown className="text-brand-amber w-6 h-6" />
              <div>
                <p className="text-sm font-medium text-brand-light-text dark:text-white">Faithcom Premium</p>
                <p className="text-xs text-brand-text-muted">Active subscription</p>
              </div>
            </div>
            <button onClick={() => onNavigate('subscription')} className="px-4 py-1.5 rounded-full border border-brand-amber text-brand-amber text-xs font-medium hover:bg-brand-amber/10 transition-colors">
              Manage
            </button>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-3 gap-3 mb-8">
            <div className="bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800/50 rounded-2xl p-4 flex flex-col items-center justify-center shadow-sm">
              <Flame className="w-6 h-6 text-brand-gold mb-2" />
              <p className="text-2xl font-serif text-brand-light-text dark:text-white mb-1">7</p>
              <p className="text-[10px] tracking-wider uppercase text-brand-text-muted font-bold text-center">Day<br/>Streak</p>
            </div>
            <div className="bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800/50 rounded-2xl p-4 flex flex-col items-center justify-center shadow-sm">
              <MessageCircle className="w-6 h-6 text-brand-amber mb-2" />
              <p className="text-2xl font-serif text-brand-light-text dark:text-white mb-1">12</p>
              <p className="text-[10px] tracking-wider uppercase text-brand-text-muted font-bold text-center">Confessions</p>
            </div>
            <div className="bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800/50 rounded-2xl p-4 flex flex-col items-center justify-center shadow-sm">
              <BookOpen className="w-6 h-6 text-brand-gold mb-2" />
              <p className="text-2xl font-serif text-brand-light-text dark:text-white mb-1">45</p>
              <p className="text-[10px] tracking-wider uppercase text-brand-text-muted font-bold text-center">Verses</p>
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
          <div className="space-y-3">
            <div className="bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800/50 rounded-xl p-4 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors shadow-sm">
              <div>
                <p className="text-[10px] tracking-widest uppercase text-brand-amber font-bold mb-1">Peace</p>
                <p className="text-brand-light-text dark:text-white font-serif">Overcoming Anxiety</p>
              </div>
              <button className="w-8 h-8 rounded-full border border-slate-200 dark:border-slate-700 flex items-center justify-center text-brand-gold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                <div className="w-2 h-2 rounded-full bg-brand-gold"></div>
              </button>
            </div>
          </div>

        </div>
      </main>
    </div>
  );
}
