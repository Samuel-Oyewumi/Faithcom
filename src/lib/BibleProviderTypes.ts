import type { SearchResult } from './search';

export interface BibleVersion {
  id: string;
  abbreviation: string;
  name: string;
}

export interface BibleBook {
  id: string;
  name: string;
  chapterCount: number;
}

export interface BibleVerse {
  number: number;
  text: string;
  /** A label such as "A Psalm of David.", shown but never read aloud. */
  title?: string;
}

export interface BibleProvider {
  getVersions(): Promise<BibleVersion[]>;
  getBooks(versionId: string): Promise<BibleBook[]>;
  getChapter(versionId: string, bookId: string, chapter: number): Promise<BibleVerse[]>;
  /** onDownload is told how many megabytes have arrived, when the Bible has to be downloaded first. */
  searchVerses(versionId: string, query: string, onDownload?: (megabytes: number) => void): Promise<SearchResult>;
}
