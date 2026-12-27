import type { BibleProvider } from './BibleProviderTypes';
import { getBibleVersion } from './bibleVersion';

export interface VerseRef {
  bookId: string;
  book: string;
  chapter: number;
  verse: number;
}

const BOOKS: Record<string, string> = {
  DEU: 'Deuteronomy', JOS: 'Joshua', PSA: 'Psalm', PRO: 'Proverbs', ISA: 'Isaiah', JER: 'Jeremiah',
  LAM: 'Lamentations', MIC: 'Micah', NAM: 'Nahum', ZEP: 'Zephaniah', MAT: 'Matthew', JHN: 'John', ROM: 'Romans',
  '1CO': '1 Corinthians', '2CO': '2 Corinthians', GAL: 'Galatians', EPH: 'Ephesians', PHP: 'Philippians',
  COL: 'Colossians', '2TH': '2 Thessalonians', '2TI': '2 Timothy', HEB: 'Hebrews', JAS: 'James', '1PE': '1 Peter', '1JN': '1 John',
};

// One a day, in this order, then round again. Each makes sense read on its own.
const VERSES = `
JHN 14:27, PSA 46:10, ISA 41:10, PHP 4:13, LAM 3:22, PRO 3:5, ROM 8:28, PSA 27:14, MAT 11:28, JOS 1:9,
2CO 5:17, PSA 34:8, JER 29:11, EPH 2:10, ISA 40:31, PSA 91:1, JHN 3:16, PHP 4:6, NAM 1:7, 1PE 5:7,
PSA 121:2, ROM 8:1, ISA 26:3, GAL 2:20, PSA 118:24, HEB 11:1, PRO 18:10, 2TI 1:7, PSA 103:12, JHN 8:12,
DEU 31:8, ROM 15:13, PSA 37:4, 1JN 4:4, ISA 43:2, COL 3:15, PSA 147:3, JHN 16:33, MIC 6:8, PHP 4:19,
PSA 119:105, ROM 12:2, ZEP 3:17, HEB 13:8, PSA 62:2, 1CO 16:14, ISA 53:5, JAS 1:5, PSA 145:18, 1JN 4:19,
PRO 16:3, JHN 15:5, PSA 139:14, 2CO 12:9, ROM 8:31, ROM 5:8, PSA 28:7, 2TH 3:3, ISA 54:17, PSA 100:5
`;

export const DAILY_VERSES: VerseRef[] = VERSES.split(',').map((entry) => {
  const [bookId, place] = entry.trim().split(' ');
  const [chapter, verse] = place.split(':').map(Number);
  return { bookId, book: BOOKS[bookId], chapter, verse };
});

export const verseLabel = (r: VerseRef) => `${r.book} ${r.chapter}:${r.verse}`;

/** The verse for the listener's own calendar day; it changes at their midnight. */
export function getDailyVerse(now = new Date()): VerseRef {
  const day = Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000);
  return DAILY_VERSES[day % DAILY_VERSES.length];
}

const CACHE_KEY = 'faithcom-daily-verse';

/** The words of a verse. Kept on the device so Home fetches them once a day. */
export async function getVerseText(ref: VerseRef, bible: BibleProvider): Promise<string> {
  const label = verseLabel(ref);
  const version = getBibleVersion().id;
  try {
    const saved = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null');
    if (saved?.label === label && saved.version === version) return saved.text;
  } catch (e) {
    // damaged data: fetch it again
  }
  const verses = await bible.getChapter(version, ref.bookId, ref.chapter);
  let text = verses.find((v) => v.number === ref.verse)?.text;
  if (!text) throw new Error(`${label} not found`);
  if (!text.includes('“')) text = text.replace('”', ''); // the speech began in an earlier verse
  localStorage.setItem(CACHE_KEY, JSON.stringify({ label, version, text }));
  return text;
}

/** The verse the reading screen should open at, set just before going there. */
export const readingHandoff: { verse: VerseRef | null } = { verse: null };
