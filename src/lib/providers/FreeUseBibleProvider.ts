import { FreeUseBibleApi } from 'free-use-bible-api';
import { BibleProvider, BibleVersion, BibleBook, BibleVerse } from '../BibleProviderTypes';
import { bookName, PackedBook, packBible, packedBooks, packedChapter, packedVerses, readChapter } from '../packedBible';
import { Problem } from '../api';
import { BIBLE_VERSIONS } from '../bibleVersion';
import { savedText } from '../offline';
import { searchBible, SearchResult, SearchVerse, stemsOf } from '../search';

const api = new FreeUseBibleApi();

// Part of the name of everything saved. Raise it when the text is prepared differently, so old copies are not used.
const SAVED = 'v1';

// Comes with the app, so it opens and can be searched without internet
const BUILT_IN = 'BSB';

const STALLED = 30_000; // no part of a download for this long: give up and say so

let builtIn: Promise<PackedBook[]> | null = null;

/** The Bible that comes with the app, or null for the others and if it cannot be read. */
async function packed(versionId: string): Promise<PackedBook[] | null> {
  if (versionId !== BUILT_IN) return null;
  builtIn ??= fetch('/bible/bsb.json').then((res) => {
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  });
  try {
    return await builtIn;
  } catch (e) {
    console.error('Could not open the Bible that comes with the app', e);
    builtIn = null;
    return null;
  }
}

export class FreeUseBibleProvider implements BibleProvider {
  private searchIndex: Record<string, SearchVerse[]> = {};
  private downloads: Record<string, Promise<Omit<SearchVerse, 'stems'>[]>> = {};
  private onDownload?: (megabytes: number) => void;

  async getVersions(): Promise<BibleVersion[]> {
    return BIBLE_VERSIONS;
  }

  async getBooks(versionId: string): Promise<BibleBook[]> {
    const books = await packed(versionId);
    if (books) return packedBooks(books);
    return savedText(`${SAVED}|books|${versionId}`, () => this.loadBooks(versionId));
  }

  async getChapter(versionId: string, bookId: string, chapter: number): Promise<BibleVerse[]> {
    const books = await packed(versionId);
    if (books) return packedChapter(books, bookId, chapter);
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
      return readChapter(bookId, res?.chapter?.content ?? []);
    } catch (err) {
      console.error('Failed to get chapter', err);
      throw new Error(`Failed to load chapter ${chapter} of ${bookId}`);
    }
  }

  async searchVerses(versionId: string, query: string, onDownload?: (megabytes: number) => void): Promise<SearchResult> {
    this.onDownload = onDownload;
    try {
      this.searchIndex[versionId] ??= (await this.wholeBible(versionId)).map((v) => ({ ...v, stems: stemsOf(v.text) }));
      return searchBible(this.searchIndex[versionId], query);
    } catch (err) {
      console.error('Search failed', err);
      throw err;
    }
  }

  private async wholeBible(versionId: string): Promise<Omit<SearchVerse, 'stems'>[]> {
    const books = await packed(versionId);
    if (books) return packedVerses(books);
    // Leaving the page and coming back joins the download already running
    this.downloads[versionId] ??= savedText(`${SAVED}|whole|${versionId}`, () => this.downloadBible(versionId)).finally(() => { delete this.downloads[versionId]; });
    return this.downloads[versionId];
  }

  private async downloadBible(versionId: string): Promise<Omit<SearchVerse, 'stems'>[]> {
    const stop = new AbortController();
    let timer = setTimeout(() => stop.abort(), STALLED);
    this.onDownload?.(0);
    try {
      const res = await fetch(`https://bible.helloao.org/api/${versionId}/complete.json`, { signal: stop.signal });
      if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
      const parts: Uint8Array[] = [];
      let bytes = 0;
      const reader = res.body.getReader();
      for (let part = await reader.read(); !part.done; part = await reader.read()) {
        clearTimeout(timer);
        timer = setTimeout(() => stop.abort(), STALLED);
        parts.push(part.value);
        bytes += part.value.length;
        this.onDownload?.(bytes / 1e6);
      }
      return packedVerses(packBible(JSON.parse(await new Blob(parts as BlobPart[]).text())));
    } catch (e) {
      console.error('Could not download the Bible', e);
      const name = BIBLE_VERSIONS.find((v) => v.id === versionId)?.name ?? 'Bible';
      throw new Problem(navigator.onLine
        ? `The ${name} did not finish downloading because the internet is too slow or stopped. Try again, or choose the Berean Standard Bible, which needs no download.`
        : `You are offline, and the ${name} has to download once before you can search it. Connect to the internet, or choose the Berean Standard Bible, which needs no download.`);
    } finally {
      clearTimeout(timer);
    }
  }
}
