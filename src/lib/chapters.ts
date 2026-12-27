import type { BibleBook } from './BibleProviderTypes';

/** The chapter before (-1) or after (1) this one, crossing into the neighbouring book; null at either end of the Bible. */
export function neighbourChapter(books: BibleBook[], bookId: string, chapter: number, step: 1 | -1): { book: BibleBook; chapter: number } | null {
  const at = books.findIndex((b) => b.id === bookId);
  if (at < 0) return null;
  const next = chapter + step;
  if (next >= 1 && next <= books[at].chapterCount) return { book: books[at], chapter: next };
  const book = books[at + step];
  return book ? { book, chapter: step === 1 ? 1 : book.chapterCount } : null;
}

const ORDINALS: Record<string, string> = { '1': 'First', '2': 'Second', '3': 'Third' };

/** What is said before a reading starts: "Romans chapter 6.", "Psalm 23." or "First John chapter 4, verse 4." */
export function readingTitle(book: BibleBook, chapter: number, verse?: number): string {
  const name = book.name.replace(/^([123]) /, (_, n) => `${ORDINALS[n]} `);
  const place = book.id === 'PSA' ? `Psalm ${chapter}` : book.chapterCount === 1 ? name : `${name} chapter ${chapter}`;
  return `${place}${verse ? `, verse ${verse}` : ''}.`;
}
