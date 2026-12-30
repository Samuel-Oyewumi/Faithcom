/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Fragment, useState, useEffect, useRef } from 'react';
import { ScreenType } from './types';
import { WelcomeScreen } from './screens/WelcomeScreen';
import { SignInScreen } from './screens/SignInScreen';
import { HomeScreen } from './screens/HomeScreen';
import { VoiceCloneScreen } from './screens/VoiceCloneScreen';
import { ReadingScreen } from './screens/ReadingScreen';
import { ConfessionScreen } from './screens/ConfessionScreen';
import { ConfessionCreateScreen } from './screens/ConfessionCreateScreen';
import { AmbienceScreen } from './screens/AmbienceScreen';
import { SubscriptionScreen } from './screens/SubscriptionScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { SearchScreen } from './screens/SearchScreen';
import { BottomNav } from './components/BottomNav';
import { AccountNotice, NeedsAccount } from './components/AccountPanel';
import { startAccount } from './lib/account';
import { closeLast, visit } from './lib/back';

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<ScreenType>('welcome');
  const pages = useRef<ScreenType[]>(['welcome']); // the way back from this page
  const [restored, setRestored] = useState(0); // counts up when the account brought something new

  // The phone's back button: an open panel closes first, then the previous page, then the app
  useEffect(() => {
    window.faithcomBack = () => {
      if (closeLast()) return true;
      const now = pages.current[pages.current.length - 1];
      const previous = pages.current[pages.current.length - 2] ?? (localStorage.getItem('faithcom-user-name') && now !== 'home' ? 'home' : undefined);
      if (!previous) return false;
      navigateTo(previous);
      return true;
    };
    return () => { delete window.faithcomBack; };
  }, []);

  const openFirst = () => {
    const name = localStorage.getItem('faithcom-user-name');
    if (name) {
      const voiceId = localStorage.getItem('faithcom-voice-id') || localStorage.getItem('faithcom-fish-voice-id');
      if (voiceId || !localStorage.getItem('faithcom-account')) { // recording a voice needs an account; Home offers one
        navigateTo('home');
      } else {
        pages.current = [];
        navigateTo('clone');
      }
    }
  };

  useEffect(() => {
    openFirst();
    startAccount({
      canRestore: () => ['welcome', 'home'].includes(pages.current[pages.current.length - 1]),
      onRestored: () => setRestored((n) => n + 1),
      onSignedIn: openFirst,
    });
  }, []);

  const navigateTo = (screen: ScreenType) => {
    pages.current = visit(pages.current, screen);
    setCurrentScreen(screen);
    window.scrollTo(0, 0);
  };

  const renderScreen = () => {
    switch (currentScreen) {
      case 'welcome':
        return <WelcomeScreen onNavigate={navigateTo} />;
      case 'signin':
        return <SignInScreen onNavigate={navigateTo} />;
      case 'home':
        return <Fragment key={restored}><HomeScreen onNavigate={navigateTo} /></Fragment>;
      case 'clone':
        return <NeedsAccount onNotNow={() => navigateTo('home')}><VoiceCloneScreen onNavigate={navigateTo} /></NeedsAccount>;
      case 'reading':
        return <ReadingScreen onNavigate={navigateTo} />;
      case 'confessions':
        return <ConfessionScreen onNavigate={navigateTo} />;
      case 'create-confession':
        return <ConfessionCreateScreen onNavigate={navigateTo} />;
      case 'ambience':
        return <AmbienceScreen onNavigate={navigateTo} />;
      case 'subscription':
        return <SubscriptionScreen onNavigate={navigateTo} />;
      case 'settings':
        return <SettingsScreen onNavigate={navigateTo} />;
      case 'profile':
        return <ProfileScreen onNavigate={navigateTo} />;
      case 'search':
        return <SearchScreen onNavigate={navigateTo} />;
      default:
        return <WelcomeScreen onNavigate={navigateTo} />;
    }
  };

  return (
    <div className="bg-brand-light-bg dark:bg-brand-bg min-h-screen text-brand-light-text dark:text-white font-sans selection:bg-brand-gold/30">
      <AccountNotice />
      {renderScreen()}
      <BottomNav currentScreen={currentScreen} onNavigate={navigateTo} />
    </div>
  );
}
