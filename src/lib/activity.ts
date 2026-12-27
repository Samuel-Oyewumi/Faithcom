import { getSaidToday } from './confessionsStore';

// What the user has really listened to, counted on this device.
const KEY = 'faithcom-activity';

interface Activity {
  lastDay: string; // last day anything was heard
  streak: number; // days in a row, up to lastDay
  confessions: number;
  verses: number;
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const dayBefore = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);

function load(now: Date): Activity {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (saved) return saved;
  } catch (e) {
    // damaged data: start counting again
  }
  // First use: carry over the confessions already counted today
  const confessions = Object.values(getSaidToday(now)).reduce((sum, n) => sum + n, 0);
  return { lastDay: confessions ? dayKey(now) : '', streak: confessions ? 1 : 0, confessions, verses: 0 };
}

export function getActivity(now = new Date()) {
  const { lastDay, streak, confessions, verses } = load(now);
  // Yesterday's streak still stands until today is over
  const alive = lastDay === dayKey(now) || lastDay === dayKey(dayBefore(now));
  return { streak: alive ? streak : 0, confessions, verses };
}

/** Call once each time a confession or verse has been heard to the end. */
export function addActivity(kind: 'confessions' | 'verses', now = new Date()) {
  const current = load(now);
  const today = dayKey(now);
  const streak = current.lastDay === today ? current.streak : getActivity(now).streak + 1;
  localStorage.setItem(KEY, JSON.stringify({ ...current, lastDay: today, streak, [kind]: current[kind] + 1 }));
}
