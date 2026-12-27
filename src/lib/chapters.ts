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
