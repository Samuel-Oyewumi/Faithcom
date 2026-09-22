import { ChevronLeft, LogOut, Settings as SettingsIcon, Mic, Shield, PlayCircle, Bell, UserCircle } from 'lucide-react';
import { ScreenType } from '../types';

interface SettingsScreenProps {
  onNavigate: (screen: ScreenType) => void;
}

export function SettingsScreen({ onNavigate }: SettingsScreenProps) {
  return (
    <div className="min-h-screen bg-brand-light-bg dark:bg-brand-bg flex flex-col pb-24">
      {/* Header */}
      <header className="flex justify-between items-center p-6 border-b border-slate-200 dark:border-slate-800/50">
        <button onClick={() => onNavigate('home')} className="text-brand-text-muted hover:text-brand-light-text dark:text-white transition-colors">
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h1 className="text-xl font-serif text-brand-gold">Settings</h1>
        <div className="w-6 h-6"></div>
      </header>

      <main className="flex-1 px-6 py-6 flex flex-col items-center">
        <div className="w-full max-w-md space-y-2">
          {/* Voice & Playback */}
          <p className="text-[10px] tracking-widest uppercase text-brand-text-muted font-bold mt-4 mb-2 px-4">Voice & Playback</p>
          
          <button className="w-full bg-brand-light-surface dark:bg-brand-surface shadow-sm dark:shadow-none border border-slate-200 dark:border-slate-800/50 p-4 rounded-xl flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
            <div className="flex items-center gap-3">
              <Mic className="text-brand-gold w-5 h-5" />
              <span className="text-brand-light-text dark:text-white font-medium text-sm">Voice re-record</span>
            </div>
            <ChevronLeft className="w-4 h-4 text-brand-text-muted rotate-180" />
          </button>
          
          <button className="w-full bg-brand-light-surface dark:bg-brand-surface shadow-sm dark:shadow-none border border-slate-200 dark:border-slate-800/50 p-4 rounded-xl flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
            <div className="flex items-center gap-3">
              <PlayCircle className="text-brand-gold w-5 h-5" />
              <span className="text-brand-light-text dark:text-white font-medium text-sm">Playback defaults</span>
            </div>
            <ChevronLeft className="w-4 h-4 text-brand-text-muted rotate-180" />
          </button>

          {/* Account */}
          <p className="text-[10px] tracking-widest uppercase text-brand-text-muted font-bold mt-8 mb-2 px-4">Account</p>
          
          <button onClick={() => onNavigate('subscription')} className="w-full bg-brand-light-surface dark:bg-brand-surface shadow-sm dark:shadow-none border border-slate-200 dark:border-slate-800/50 p-4 rounded-xl flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
            <div className="flex items-center gap-3">
              <UserCircle className="text-brand-gold w-5 h-5" />
              <span className="text-brand-light-text dark:text-white font-medium text-sm">Subscription</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase tracking-wider text-brand-amber font-bold bg-brand-amber/10 px-2 py-0.5 rounded-full">Pro</span>
              <ChevronLeft className="w-4 h-4 text-brand-text-muted rotate-180" />
            </div>
          </button>

          <button className="w-full bg-brand-light-surface dark:bg-brand-surface shadow-sm dark:shadow-none border border-slate-200 dark:border-slate-800/50 p-4 rounded-xl flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
            <div className="flex items-center gap-3">
              <SettingsIcon className="text-brand-gold w-5 h-5" />
              <span className="text-brand-light-text dark:text-white font-medium text-sm">Account details</span>
            </div>
            <ChevronLeft className="w-4 h-4 text-brand-text-muted rotate-180" />
          </button>

          {/* Preferences */}
          <p className="text-[10px] tracking-widest uppercase text-brand-text-muted font-bold mt-8 mb-2 px-4">Preferences & Security</p>
          
          <button className="w-full bg-brand-light-surface dark:bg-brand-surface shadow-sm dark:shadow-none border border-slate-200 dark:border-slate-800/50 p-4 rounded-xl flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
            <div className="flex items-center gap-3">
              <Bell className="text-brand-gold w-5 h-5" />
              <span className="text-brand-light-text dark:text-white font-medium text-sm">Notifications</span>
            </div>
            <ChevronLeft className="w-4 h-4 text-brand-text-muted rotate-180" />
          </button>

          <button className="w-full bg-brand-light-surface dark:bg-brand-surface shadow-sm dark:shadow-none border border-slate-200 dark:border-slate-800/50 p-4 rounded-xl flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
            <div className="flex items-center gap-3">
              <Shield className="text-brand-gold w-5 h-5" />
              <span className="text-brand-light-text dark:text-white font-medium text-sm">Privacy & Data</span>
            </div>
            <ChevronLeft className="w-4 h-4 text-brand-text-muted rotate-180" />
          </button>

          {/* Sign Out */}
          <button className="w-full mt-8 p-4 rounded-xl flex items-center justify-center gap-2 text-brand-text-muted hover:text-brand-light-text dark:text-white transition-colors">
            <LogOut className="w-4 h-4" />
            <span className="text-sm font-medium">Sign Out</span>
          </button>
        </div>
      </main>
    </div>
  );
}
