import React, { useState } from 'react';
import { ChevronLeft, Search, Loader2, BookOpen } from 'lucide-react';
import { ScreenType } from '../types';
import { bibleProvider } from '../lib/bibleProvider';
import { BibleVerse } from '../lib/BibleProviderTypes';

interface SearchScreenProps {
  onNavigate: (screen: ScreenType, params?: any) => void;
}

export function SearchScreen({ onNavigate }: SearchScreenProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<BibleVerse[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState('');
  const [hasSearched, setHasSearched] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setIsSearching(true);
    setError('');
    setHasSearched(true);

    try {
      const verses = await bibleProvider.searchVerses('BSB', query);
      setResults(verses);
    } catch (err) {
      setError('Failed to search. Please try again.');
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
        <form onSubmit={handleSearch} className="w-full max-w-md relative mb-8">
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
            <div className="flex justify-center py-12">
              <Loader2 className="w-8 h-8 text-brand-gold animate-spin" />
            </div>
          ) : error ? (
            <div className="text-red-400 text-center py-8">{error}</div>
          ) : results.length > 0 ? (
            <div className="space-y-4">
              {results.map((verse, index) => (
                <div 
                  key={index} 
                  className="bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800/50 rounded-2xl p-4 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors shadow-sm"
                  onClick={() => onNavigate('reading')}
                >
                  <p className="text-brand-light-text dark:text-white font-serif mb-2 line-clamp-3">{verse.text}</p>
                </div>
              ))}
            </div>
          ) : hasSearched ? (
            <div className="text-brand-text-muted text-center py-8">No results found for "{query}"</div>
          ) : (
            <div className="text-brand-text-muted text-center py-12">
              <BookOpen className="w-12 h-12 text-brand-gold/20 mx-auto mb-4" />
              <p>Search for a verse, keyword, or topic.</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
