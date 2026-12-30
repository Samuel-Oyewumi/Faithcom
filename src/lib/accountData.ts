// What an account keeps, and how a phone's copy and the account's copy become one without losing anything.
import { isOwnSound } from './ownSounds';

type Kind =
  | 'mine' // one value; on the first sign-in the one already on this phone wins
  | 'setting' // one value; on the first sign-in the account's wins, because a phone fills in defaults by itself
  | 'entries' // many things by name, joined one by one
  | 'notes' // the same, but two different notes on one chapter are both kept
  | 'list'
  | 'activity';

const KEPT: Record<string, Kind> = {
  'faithcom-user-name': 'mine',
  'faithcom-profile-name': 'mine',
  'faithcom-fish-voice-id': 'mine',
  'faithcom-voice-id': 'mine',
  'faithcom-confessions': 'entries',
  'faithcom-stress': 'entries',
  'faithcom-notes': 'notes',
  'faithcom-confession-favourites': 'list',
  'faithcom-bookmarks': 'list',
  'faithcom-activity': 'activity',
  'faithcom-bible-version': 'setting',
  'faithcom-reading-style': 'setting',
  'faithcom-playback-speed': 'setting',
  'faithcom-verse-pause': 'setting',
  'faithcom-mix': 'setting',
  'faithcom-confession-style': 'setting',
  'faithcom-confession-pause': 'setting',
  'faithcom-confession-repeats': 'setting',
  'faithcom-confession-my-turn': 'setting',
  'faithcom-confession-build-up': 'setting',
  theme: 'setting',
};

export type Snapshot = Record<string, unknown>;
type Entries = Record<string, unknown>;
interface Activity { lastDay: string; streak: number; confessions: number; verses: number }

const isEntries = (v: unknown): v is Entries => !!v && typeof v === 'object' && !Array.isArray(v);

function valid(kind: Kind, v: unknown): boolean {
  if (kind === 'list') return Array.isArray(v);
  if (kind === 'activity') return isEntries(v) && typeof v.lastDay === 'string' && [v.streak, v.confessions, v.verses].every(Number.isFinite);
  if (kind === 'entries' || kind === 'notes') return isEntries(v);
  return typeof v === 'string';
}

const isText = (kind: Kind) => kind === 'mine' || kind === 'setting';

/** Everything on this device that belongs in the account. Damaged values are left out, never saved over good ones. */
export function takeSnapshot(): Snapshot {
  const found: Snapshot = {};
  for (const [key, kind] of Object.entries(KEPT)) {
    const raw = localStorage.getItem(key);
    if (raw === null) continue;
    try {
      const value = isText(kind) ? raw : JSON.parse(raw);
      if (valid(kind, value)) found[key] = value;
    } catch {
      // damaged
    }
  }
  return found;
}

// The database returns the parts of an object in its own order, so order must not count
const steady = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(steady) : isEntries(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, steady(v[k])])) : v;
export const same = (a: unknown, b: unknown) => JSON.stringify(steady(a)) === JSON.stringify(steady(b));

const bothNotes = (a: unknown, b: unknown) => {
  const [mine, theirs] = [String(a), String(b)];
  if (mine.includes(theirs)) return mine;
  return theirs.includes(mine) ? theirs : `${mine}\n\n${theirs}`;
};

function mergeEntries(before: Entries, here: Entries, there: Entries, notes: boolean): Entries {
  const merged: [string, unknown][] = [];
  for (const id of new Set([...Object.keys(there), ...Object.keys(here)])) {
    const [was, mine, theirs] = [before[id], here[id], there[id]];
    let value = mine;
    if (same(mine, was)) value = theirs; // only the account changed, or nothing did
    else if (same(theirs, was) || same(mine, theirs)) value = mine;
    else if (mine === undefined) value = theirs; // deleted here but edited there: keep the edit
    else if (theirs !== undefined && notes) value = bothNotes(mine, theirs);
    if (value !== undefined) merged.push([id, value]);
  }
  return Object.fromEntries(merged);
}

function mergeLists(before: unknown[], here: unknown[], there: unknown[]): unknown[] {
  const kept = here.filter((x) => there.includes(x) || !before.includes(x));
  return [...kept, ...there.filter((x) => !here.includes(x) && !before.includes(x))];
}

const dayNumber = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d) || 0;
};

function mergeActivity(before: Activity | undefined, here: Activity, there: Activity): Activity {
  const total = (k: 'confessions' | 'verses') => Math.max(0, there[k] + here[k] - (before?.[k] ?? 0));
  const [a, b] = [dayNumber(here.lastDay), dayNumber(there.lastDay)];
  const latest = a > b || (a === b && here.streak >= there.streak) ? here : there;
  return { lastDay: latest.lastDay, streak: latest.streak, confessions: total('confessions'), verses: total('verses') };
}

/**
 * `before` is what this device held the last time it was saved, so a deletion can be told from something
 * the other phone added. It is null on the first sign-in, when both copies are simply added together.
 */
export function merge(before: Snapshot | null, here: Snapshot, there: Snapshot | null): Snapshot {
  const merged: Snapshot = {};
  for (const [key, kind] of Object.entries(KEPT)) {
    const was = before?.[key];
    const mine = here[key] ?? was; // missing here is damage or a cleared browser, not a deletion
    const theirs = there && valid(kind, there[key]) ? there[key] : undefined;
    if (mine === undefined || theirs === undefined) {
      if (mine !== undefined || theirs !== undefined) merged[key] = mine ?? theirs;
    } else if (isText(kind)) {
      merged[key] = (was === undefined ? kind === 'mine' : mine !== was) ? mine : theirs;
    } else if (kind === 'list') {
      merged[key] = mergeLists((was as unknown[]) ?? [], mine as unknown[], theirs as unknown[]);
    } else if (kind === 'activity') {
      merged[key] = mergeActivity(was as Activity | undefined, mine as Activity, theirs as Activity);
    } else {
      merged[key] = mergeEntries((was as Entries) ?? {}, mine as Entries, theirs as Entries, kind === 'notes');
    }
  }
  return merged;
}

/** Own sounds stay on the phone they were added to, so another phone keeps its own choice of sound. */
function playableHere(mix: string): boolean {
  try {
    const { ambience, music } = JSON.parse(mix);
    return !isOwnSound(String(ambience)) && !isOwnSound(String(music));
  } catch {
    return false;
  }
}

/** Puts the account's things on this device. True when something changed. */
export function writeSnapshot(next: Snapshot): boolean {
  const here = takeSnapshot();
  let changed = false;
  for (const [key, kind] of Object.entries(KEPT)) {
    const value = next[key];
    if (value === undefined || same(value, here[key])) continue;
    if (key === 'faithcom-mix' && !playableHere(value as string)) continue;
    localStorage.setItem(key, isText(kind) ? (value as string) : JSON.stringify(value));
    changed = true;
  }
  return changed;
}

/** After signing out, so the next person on this phone does not find them. */
export function removeSnapshot() {
  for (const key of [...Object.keys(KEPT), 'faithcom-search-history', 'faithcom-confession-today']) localStorage.removeItem(key);
}
