import { FreeUseBibleApi } from 'free-use-bible-api';
import { BibleProvider, BibleVersion, BibleBook, BibleVerse } from '../BibleProviderTypes';
import { splitTitle, verseText } from '../verseText';
import { BIBLE_VERSIONS } from '../bibleVersion';
import { searchBible, SearchResult, SearchVerse, stemsOf } from '../search';

const api = new FreeUseBibleApi();

// So that a place reads "Psalm 23" in every Bible
const bookName = (name: string) => (name === 'Psalms' ? 'Psalm' : name);

export class FreeUseBibleProvider implements BibleProvider {
  private searchIndex: Record<string, SearchVerse[]> = {};

  async getVersions(): Promise<BibleVersion[]> {
    return BIBLE_VERSIONS;
  }

  async getBooks(versionId: string): Promise<BibleBook[]> {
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

  async getChapter(versionId: string, bookId: string, chapter: number): Promise<BibleVerse[]> {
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
      this.searchIndex[versionId] ??= await this.loadSearchIndex(versionId);
      return searchBible(this.searchIndex[versionId], query);
    } catch (err) {
      console.error('Search failed', err);
      throw new Error('Failed to search verses');
    }
  }

  private async loadSearchIndex(versionId: string): Promise<SearchVerse[]> {
    const complete: any = await api.getCompleteTranslation(versionId);
    const index: SearchVerse[] = [];
    for (const book of complete.books) {
      for (const { chapter } of book.chapters) {
        for (const content of chapter.content) {
          if (content.type !== 'verse') continue;
          const { text } = splitTitle(book.id, content.content);
          if (text) index.push({ bookId: book.id, book: bookName(book.name), chapter: chapter.number, verse: content.number, text, stems: stemsOf(text) });
        }
      }
    }
    return index;
  }
}
