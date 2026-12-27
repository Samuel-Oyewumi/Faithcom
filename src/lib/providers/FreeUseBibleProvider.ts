import { FreeUseBibleApi } from 'free-use-bible-api';
import { BibleProvider, BibleVersion, BibleBook, BibleVerse } from '../BibleProviderTypes';
import { splitTitle } from '../verseText';

const api = new FreeUseBibleApi();

export class FreeUseBibleProvider implements BibleProvider {
  private completeTranslationCache: Record<string, any> = {};

  async getVersions(): Promise<BibleVersion[]> {
    return [
      { id: 'BSB', abbreviation: 'BSB', name: 'Berean Standard Bible' },
      { id: 'ENGWEBP', abbreviation: 'WEB', name: 'World English Bible' }
    ];
  }

  async getBooks(versionId: string): Promise<BibleBook[]> {
    try {
      const res = await api.getTranslationBooks(versionId);
      
      return res.books.map((b: any) => ({
        id: b.id,
        name: b.name,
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
        for (const content of res.chapter.content) {
          if (content.type === 'verse') {
            const verse = splitTitle(bookId, content.content);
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

  async searchVerses(versionId: string, query: string): Promise<BibleVerse[]> {
    try {
      if (!this.completeTranslationCache[versionId]) {
        this.completeTranslationCache[versionId] = await api.getCompleteTranslation(versionId);
      }
      
      const completeData = this.completeTranslationCache[versionId];
      const results: BibleVerse[] = [];
      const lowerQuery = query.toLowerCase();
      
      for (const book of completeData.books) {
        for (const { chapter } of book.chapters) {
          for (const content of chapter.content) {
             if (content.type !== 'verse') continue;
             const { text } = splitTitle(book.id, content.content);
             if (text.replace(/\s+/g, ' ').toLowerCase().includes(lowerQuery)) {
               results.push({
                 number: content.number,
                 text: `${book.name} ${chapter.number}:${content.number} - ${text}`
               });
               if (results.length > 50) return results; // Limit to 50 results
             }
          }
        }
      }
      return results;
    } catch (err) {
      console.error('Search failed', err);
      throw new Error('Failed to search verses');
    }
  }
}
