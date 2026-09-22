/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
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

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<ScreenType>('welcome');

  useEffect(() => {
    const name = localStorage.getItem('faithcom-user-name');
    if (name) {
      const voiceId = localStorage.getItem('faithcom-voice-id') || localStorage.getItem('faithcom-fish-voice-id');
      if (voiceId) {
        setCurrentScreen('home');
      } else {
        setCurrentScreen('clone');
      }
    }
  }, []);

  const navigateTo = (screen: ScreenType) => {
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
        return <HomeScreen onNavigate={navigateTo} />;
      case 'clone':
        return <VoiceCloneScreen onNavigate={navigateTo} />;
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
      {renderScreen()}
      <BottomNav currentScreen={currentScreen} onNavigate={navigateTo} />
    </div>
  );
}
