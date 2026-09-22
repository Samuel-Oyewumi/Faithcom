export type ScreenType = 'welcome' | 'signin' | 'home' | 'clone' | 'reading' | 'confessions' | 'create-confession' | 'ambience' | 'subscription' | 'settings' | 'profile' | 'search';

export interface Confession {
  id: string;
  category: string;
  title: string;
  progress: number; // 0 to 100
  lastListened: string;
}
