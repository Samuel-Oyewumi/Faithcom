import { Fingerprint, HeartPulse, Leaf, LucideIcon, MessageCircle, Wheat } from 'lucide-react';

export const CATEGORIES: { id: string; label: string; icon: LucideIcon }[] = [
  { id: 'identity', label: 'Identity', icon: Fingerprint },
  { id: 'healing', label: 'Healing', icon: HeartPulse },
  { id: 'provision', label: 'Provision', icon: Wheat },
  { id: 'peace', label: 'Peace', icon: Leaf },
];

export const categoryOf = (id: string) => CATEGORIES.find((c) => c.id === id) ?? { id, label: 'Other', icon: MessageCircle };

export const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-amber';
export const muted = 'text-slate-600 dark:text-brand-text-muted';
export const strong = 'text-brand-light-text dark:text-brand-text';
export const accentText = 'text-brand-amber-deep dark:text-brand-amber';

export const chip = (on: boolean) =>
  `inline-flex items-center gap-2 min-h-11 px-4 rounded-full text-sm font-medium transition-colors ${focusRing} ${
    on
      ? 'bg-brand-amber text-black'
      : `bg-brand-light-surface dark:bg-brand-surface ${muted} hover:text-brand-light-text dark:hover:text-white`
  }`;

export const iconButton = `w-11 h-11 rounded-full inline-flex items-center justify-center transition-colors ${focusRing} ${muted} hover:text-brand-light-text dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800/60 disabled:opacity-40`;
