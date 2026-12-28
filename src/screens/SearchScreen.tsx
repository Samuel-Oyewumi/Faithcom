import React, { useState } from 'react';
import { ChevronLeft, Search, Loader2, BookOpen, History, X } from 'lucide-react';
import { ScreenType } from '../types';
import { bibleProvider } from '../lib/bibleProvider';
import { readingHandoff, verseLabel } from '../lib/dailyVerse';
import type { SearchResult } from '../lib/search';
import { problemText } from '../lib/api';
import { getBibleVersion } from '../lib/bibleVersion';
import { addSearch, getSearchHistory, removeSearch } from '../lib/searchHistory';

interface SearchScreenProps {
  onNavigate: (screen: ScreenType, params?: any) => void;
}

export function SearchScreen({ onNavigate }: SearchScreenProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult>({ verses: [], total: 0, closest: false });
  const [isSearching, setIsSearching] = useState(false);
  const [downloaded, setDownloaded] = useState<number | null>(null); // megabytes, while a Bible is downloading
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(''); // the words the results are for
  const [history, setHistory] = useState(getSearchHistory);

  const search = async (words: string) => {
    if (!words.trim() || isSearching) return;

    setIsSearching(true);
    setError('');
    setDownloaded(null);

    try {
      setResults(await bibleProvider.searchVerses(getBibleVersion().id, words, setDownloaded));
      setSearched(words.trim());
      setHistory(addSearch(words));
    } catch (err) {
      setError(problemText(err, 'Search did not work this time. Try again. If it keeps happening, close the app and open it again.'));
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div className="min-h-screen bg-brand-light-bg dark:bg-brand-bg flex flex-col pb-24">
      {/* Header */}
      <header className="flex justify-between items-center p-6 border-b border-slate-200 dark:border-slate-800/50">
        <button onClick={() => onNavigate('home')} className="text-brand-text-muted hover:text-brand-light-text dark:hover:text-white transition-colors">
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h1 className="text-xl font-serif text-brand-gold">Search</h1>
        <div className="w-6 h-6"></div>
      </header>

      <main className="flex-1 px-6 py-6 flex flex-col items-center">
        <form onSubmit={(e: React.FormEvent) => { e.preventDefault(); search(query); }} className="w-full max-w-md relative mb-8">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search scripture..."
            className="w-full bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800 rounded-full py-3 pl-12 pr-4 text-brand-light-text dark:text-white focus:outline-none focus:border-brand-gold transition-colors"
          />
          <Search className="w-5 h-5 text-brand-text-muted absolute left-4 top-1/2 -translate-y-1/2" />
          <button type="submit" className="hidden"></button>
        </form>

        <div className="w-full max-w-md">
          {isSearching ? (
            <div role="status" className="flex flex-col items-center gap-3 py-12 text-slate-600 dark:text-brand-text-muted">
              <Loader2 className="w-8 h-8 text-brand-gold animate-spin" />
              {downloaded === null ? (
                <p>Searching the whole Bible</p>
              ) : (
                <div className="text-center">
                  <p className="font-medium text-brand-light-text dark:text-white">Downloading the {getBibleVersion().name}</p>
                  <p className="mt-1 text-sm">{downloaded.toFixed(1)} MB so far. This happens once, then search works without internet.</p>
                </div>
              )}
            </div>
          ) : error ? (
            <div role="alert" className="text-red-700 dark:text-red-400 text-center py-8">{error}</div>
          ) : !query.trim() && history.length > 0 ? (
            <section aria-labelledby="recent-searches">
              <h2 id="recent-searches" className="text-sm font-medium text-slate-600 dark:text-brand-text-muted mb-2">Recent searches</h2>
              <ul className="divide-y divide-slate-200 dark:divide-slate-800/50">
                {history.map((words) => (
                  <li key={words} className="flex items-center">
                    <button
                      type="button"
                      onClick={() => { setQuery(words); search(words); }}
                      className="flex-1 min-w-0 min-h-12 flex items-center gap-3 text-left text-brand-light-text dark:text-white"
                    >
                      <History className="w-5 h-5 flex-shrink-0 text-slate-600 dark:text-brand-text-muted" />
                      <span className="truncate">{words}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${words} from recent searches`}
                      onClick={() => setHistory(removeSearch(words))}
                      className="w-12 h-12 -mr-3 flex-shrink-0 flex items-center justify-center text-slate-600 dark:text-brand-text-muted hover:text-brand-light-text dark:hover:text-white"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : results.verses.length > 0 ? (
            <div className="space-y-4">
              <p role="status" className="text-sm text-slate-600 dark:text-brand-text-muted">
                <strong className="font-medium text-brand-light-text dark:text-white">{results.total.toLocaleString()} {results.total === 1 ? 'result' : 'results'}</strong> for “{searched}”
                {results.total > results.verses.length && <>. Showing the best {results.verses.length}.</>}
                {results.closest && <span className="block mt-1">No verse has all of those words. These are the closest.</span>}
              </p>
              {results.verses.map((verse) => (
                <button
                  key={verseLabel(verse)}
                  type="button"
                  className="w-full text-left bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800/50 rounded-2xl p-4 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors shadow-sm"
                  onClick={() => { readingHandoff.verse = verse; onNavigate('reading'); }}
                >
                  <span className="block text-sm font-medium text-brand-gold-dark dark:text-brand-gold mb-1">{verseLabel(verse)}</span>
                  <span className="block text-brand-light-text dark:text-white font-serif">{verse.text}</span>
                </button>
              ))}
            </div>
          ) : searched ? (
            <div className="text-slate-600 dark:text-brand-text-muted text-center py-8">Nothing found for “{searched}”. Try fewer words, or a place such as John 3:16.</div>
          ) : (
            <div className="text-brand-text-muted text-center py-12">
              <BookOpen className="w-12 h-12 text-brand-gold/20 mx-auto mb-4" />
              <p>Type words you remember, or a place such as John 3:16.</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
