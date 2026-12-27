import { FreeUseBibleApi } from 'free-use-bible-api';
import { BibleProvider, BibleVersion, BibleBook, BibleVerse } from '../BibleProviderTypes';
import { splitTitle, verseText } from '../verseText';
import { BIBLE_VERSIONS } from '../bibleVersion';
import { savedText } from '../offline';
import { searchBible, SearchResult, SearchVerse, stemsOf } from '../search';

const api = new FreeUseBibleApi();

// Part of the name of everything saved. Raise it when the text is prepared differently, so old copies are not used.
const SAVED = 'v1';

// So that a place reads "Psalm 23" in every Bible
const bookName = (name: string) => (name === 'Psalms' ? 'Psalm' : name);

export class FreeUseBibleProvider implements BibleProvider {
  private searchIndex: Record<string, SearchVerse[]> = {};

  async getVersions(): Promise<BibleVersion[]> {
    return BIBLE_VERSIONS;
  }

  getBooks(versionId: string): Promise<BibleBook[]> {
    return savedText(`${SAVED}|books|${versionId}`, () => this.loadBooks(versionId));
  }

  getChapter(versionId: string, bookId: string, chapter: number): Promise<BibleVerse[]> {
    return savedText(`${SAVED}|${versionId}|${bookId}|${chapter}`, () => this.loadChapter(versionId, bookId, chapter));
  }

  private async loadBooks(versionId: string): Promise<BibleBook[]> {
    try {
      const res = await api.getTranslationBooks(versionId);
      
      return res.books.map((b: any) => ({
        id: b.id,
        name: bookName(b.name),
        chapterCount: b.numberOfChapters
      }));
    } catch (err) {
      console.error('Failed to get books', err);
      throw new Error(`Failed to load books for version ${versionId}`);
    }
  }

  private async loadChapter(versionId: string, bookId: string, chapter: number): Promise<BibleVerse[]> {
    try {
      const res = await api.getTranslationBookChapter(versionId, bookId, chapter);
      
      const verses: BibleVerse[] = [];
      if (res && res.chapter && res.chapter.content) {
        let title = ''; // some Bibles give a psalm's title by itself, before verse 1
        for (const content of res.chapter.content) {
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
      }
      return verses;
    } catch (err) {
      console.error('Failed to get chapter', err);
      throw new Error(`Failed to load chapter ${chapter} of ${bookId}`);
    }
  }

  async searchVerses(versionId: string, query: string): Promise<SearchResult> {
    try {
      this.searchIndex[versionId] ??= (await savedText(`${SAVED}|whole|${versionId}`, () => this.loadWholeBible(versionId))).map((v) => ({ ...v, stems: stemsOf(v.text) }));
      return searchBible(this.searchIndex[versionId], query);
    } catch (err) {
      console.error('Search failed', err);
      throw new Error('Failed to search verses');
    }
  }

  private async loadWholeBible(versionId: string): Promise<Omit<SearchVerse, 'stems'>[]> {
    const complete: any = await api.getCompleteTranslation(versionId);
    const index: Omit<SearchVerse, 'stems'>[] = [];
    for (const book of complete.books) {
      for (const { chapter } of book.chapters) {
        for (const content of chapter.content) {
          if (content.type !== 'verse') continue;
          const { text } = splitTitle(book.id, content.content);
          if (text) index.push({ bookId: book.id, book: bookName(book.name), chapter: chapter.number, verse: content.number, text });
        }
      }
    }
    return index;
  }
}
