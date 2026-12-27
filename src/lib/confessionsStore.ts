export interface Confession {
  id: string;
  title: string;
  text: string;
  category: string;
}

const STORE_KEY = 'faithcom-confessions';
const FAVOURITES_KEY = 'faithcom-confession-favourites';
const TODAY_KEY = 'faithcom-confession-today';

const DEFAULT_CONFESSIONS: Record<string, Confession> = {
  'identity-1': { id: 'identity-1', title: 'I am a New Creation', text: 'I am a new creation in Christ. The old has passed away; behold, the new has come.', category: 'identity' },
  'peace-1': { id: 'peace-1', title: 'Rest in the Storm', text: 'I have the peace of God which transcends all understanding guarding my heart and mind.', category: 'peace' },
  'provision-1': { id: 'provision-1', title: 'Abundant Grace', text: 'My God shall supply all my needs according to His riches in glory.', category: 'provision' },
  'healing-1': { id: 'healing-1', title: 'Restoration', text: 'I am healed and restored. He sent His word and healed me.', category: 'healing' }
};

function read<T>(key: string, fallback: T): T {
  try {
    const stored = localStorage.getItem(key);
    return stored ? (JSON.parse(stored) as T) : fallback;
  } catch (e) {
    return fallback;
  }
}

export function getConfessions(): Record<string, Confession> {
  return read(STORE_KEY, { ...DEFAULT_CONFESSIONS });
}

export function saveConfession(confession: Confession) {
  localStorage.setItem(STORE_KEY, JSON.stringify({ ...getConfessions(), [confession.id]: confession }));
}

export function deleteConfession(id: string) {
  const { [id]: _removed, ...rest } = getConfessions();
  localStorage.setItem(STORE_KEY, JSON.stringify(rest));
}

/** Written by the user, so it can be edited and deleted. */
export const isOwnConfession = (id: string) => id.startsWith('custom-');

/** The name to show: older saved confessions all share one meaningless title, so use their words. */
export function confessionName(c: Confession): string {
  if (c.title && c.title !== 'Personal Confession') return c.title;
  const words = c.text.trim().split(/\s+/);
  return words.length > 6 ? `${words.slice(0, 6).join(' ').replace(/[,;:.]$/, '')}…` : c.text.trim();
}

export const getFavourites = (): string[] => read<string[]>(FAVOURITES_KEY, []);

export function toggleFavourite(id: string): string[] {
  const current = getFavourites();
  const next = current.includes(id) ? current.filter((f) => f !== id) : [...current, id];
  localStorage.setItem(FAVOURITES_KEY, JSON.stringify(next));
  return next;
}

// How many times each confession has been spoken today (starts again every day).
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

export function getSaidToday(now = new Date()): Record<string, number> {
  const log = read<{ day: string; counts: Record<string, number> } | null>(TODAY_KEY, null);
  return log?.day === dayKey(now) ? log.counts : {};
}

export function addSaidToday(id: string, now = new Date()): Record<string, number> {
  const counts = getSaidToday(now);
  const next = { ...counts, [id]: (counts[id] ?? 0) + 1 };
  localStorage.setItem(TODAY_KEY, JSON.stringify({ day: dayKey(now), counts: next }));
  return next;
}

/** What the library and the writing screen hand to each other when switching. */
export const confessionHandoff: { editId: string | null; openId: string | null } = { editId: null, openId: null };
