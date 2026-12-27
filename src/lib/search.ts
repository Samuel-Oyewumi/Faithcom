import type { VerseRef } from './dailyVerse';

export interface SearchVerse extends VerseRef {
  text: string;
  /** The words of the verse, ready for comparing. */
  stems: string[];
}

export interface SearchResult {
  verses: SearchVerse[];
  /** How many were found, which can be more than are listed. */
  total: number;
  /** True when no verse has every important word and these are the nearest. */
  closest: boolean;
}

const LIMIT = 50;

// Bibles differ in these ("God is my refuge", "God is our refuge"), so they only affect the order
const SMALL_WORDS = new Set(
  ('a an the and or but of in on to for from by with at as is are am was were be been being it its this that these those ' +
    'i me my mine we us our ours you your yours he him his she her hers they them their theirs who whom which what ' +
    'will shall would should can could may might must do does did has have had not no so if then there ' +
    'thee thou thy thine ye unto hath doth art shalt wilt hast').split(' '),
);

const wordsOf = (text: string) =>
  text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'\u2018\u2019]/g, '').split(/[^a-z0-9]+/).filter(Boolean);

/** loves, loved, loving and loveth all count as love. */
const stem = (word: string) =>
  word.length <= 4 || word.endsWith('ss') ? word.replace(/e$/, '') : word.replace(/(ing|ed|eth|es|s)$/, '').replace(/e$/, '');

export const stemsOf = (text: string) => wordsOf(text).map(stem);

/** How many of the words appear in the same order. */
function inOrder(a: string[], b: string[]): number {
  let row = new Array(b.length + 1).fill(0);
  for (const word of a) {
    const next = [0];
    for (let j = 0; j < b.length; j++) next.push(word === b[j] ? row[j] + 1 : Math.max(row[j + 1], next[j]));
    row = next;
  }
  return row[b.length];
}

/** "Psalm 46:1", "1 john 4 4" or "Rom 8" */
function findReference(all: SearchVerse[], query: string): SearchVerse[] {
  const m = query.trim().toLowerCase().match(/^((?:[123]\s*)?[a-z][a-z ]*?)\.?\s*(\d+)(?:\s*[:.\s]\s*(\d+))?$/);
  if (!m) return [];
  const flat = (s: string) => s.toLowerCase().replace(/\s/g, '');
  const name = flat(m[1]).replace(/^psalms$/, 'psalm');
  if (name.length < 3) return [];
  const book = all.find((v) => flat(v.book) === name) ?? all.find((v) => flat(v.book).startsWith(name));
  if (!book) return [];
  return all.filter((v) => v.bookId === book.bookId && v.chapter === Number(m[2]) && (!m[3] || v.verse === Number(m[3])));
}

export function searchBible(all: SearchVerse[], query: string): SearchResult {
  const reference = findReference(all, query);
  if (reference.length) return { verses: reference.slice(0, LIMIT), total: reference.length, closest: false };

  const asked = stemsOf(query);
  const important = [...new Set(wordsOf(query).filter((w) => !SMALL_WORDS.has(w)).map(stem))];
  const needed = important.length ? important : [...new Set(asked)];
  if (!needed.length) return { verses: [], total: 0, closest: false };

  const phrase = ` ${asked.join(' ')} `;
  const found = all
    .map((verse) => ({ verse, hits: needed.filter((w) => verse.stems.includes(w)).length }))
    .filter((f) => f.hits > 0 && f.hits >= needed.length / 2);
  const full = found.filter((f) => f.hits === needed.length);

  const ranked = (full.length ? full : found)
    .map((f) => ({
      verse: f.verse,
      score:
        f.hits * 100 +
        (` ${f.verse.stems.join(' ')} `.includes(phrase) ? 1000 : 0) +
        inOrder(asked, f.verse.stems) * 10 -
        f.verse.stems.length * 0.2,
    }))
    .sort((a, b) => b.score - a.score); // equal scores keep Bible order
  return { verses: ranked.slice(0, LIMIT).map((r) => r.verse), total: ranked.length, closest: !full.length && ranked.length > 0 };
}
