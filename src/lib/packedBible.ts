import type { BibleBook, BibleVerse } from './BibleProviderTypes';
import type { SearchVerse } from './search';
import { splitTitle, verseText } from './verseText';

/** Number, text and title of a verse; most have no title. Kept short because every letter is in the app's size. */
type PackedVerse = [number, string, string?];

/** Chapter 1 is chapters[0]. */
export interface PackedBook {
  id: string;
  name: string;
  chapters: PackedVerse[][];
}

// So that a place reads "Psalm 23" in every Bible
export const bookName = (name: string) => (name === 'Psalms' ? 'Psalm' : name);

/** The verses of a chapter, from the way the Bible service sends it. */
export function readChapter(bookId: string, contents: any[]): BibleVerse[] {
  const verses: BibleVerse[] = [];
  let title = ''; // some Bibles give a psalm's title by itself, before verse 1
  for (const content of contents) {
    if (content.type === 'hebrew_subtitle') {
      const words = verseText(content.content);
      if (!/^Psalms \d/.test(words)) title = words; // not "Psalms 1–41", the name of a whole part
    }
    if (content.type === 'verse') {
      const verse = splitTitle(bookId, content.content);
      verse.title ||= title;
      title = '';
      // The World English Bible moves a few verses into footnotes, leaving nothing to read
      if (verse.text) verses.push({ number: content.number, ...verse });
    }
  }
  return verses;
}

export const packBible = (complete: any): PackedBook[] =>
  complete.books.map((book: any) => ({
    id: book.id,
    name: bookName(book.name),
    chapters: book.chapters.map(({ chapter }: any) =>
      readChapter(book.id, chapter.content).map((v): PackedVerse => (v.title ? [v.number, v.text, v.title] : [v.number, v.text])),
    ),
  }));

export const packedBooks = (books: PackedBook[]): BibleBook[] =>
  books.map((b) => ({ id: b.id, name: b.name, chapterCount: b.chapters.length }));

export const packedChapter = (books: PackedBook[], bookId: string, chapter: number): BibleVerse[] =>
  (books.find((b) => b.id === bookId)?.chapters[chapter - 1] ?? []).map(([number, text, title = '']) => ({ number, text, title }));

export const packedVerses = (books: PackedBook[]): Omit<SearchVerse, 'stems'>[] =>
  books.flatMap((b) =>
    b.chapters.flatMap((verses, i) => verses.map(([verse, text]) => ({ bookId: b.id, book: b.name, chapter: i + 1, verse, text }))),
  );
