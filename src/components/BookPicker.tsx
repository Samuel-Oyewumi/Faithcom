import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, X } from 'lucide-react';
import { BibleBook } from '../lib/BibleProviderTypes';
import { useBack } from '../lib/back';

interface BookPickerProps {
  books: BibleBook[];
  bookId?: string;
  chapter: number;
  onPick: (book: BibleBook, chapter: number) => void;
  onClose: () => void;
}

/** All the books first, then the chapters of the one that was tapped. */
export function BookPicker({ books, bookId, chapter, onPick, onClose }: BookPickerProps) {
  const [book, setBook] = useState<BibleBook | null>(null);
  const currentRef = useRef<HTMLButtonElement>(null);
  useBack(true, book ? () => setBook(null) : onClose);

  useEffect(() => {
    if (!book) currentRef.current?.scrollIntoView({ block: 'center' });
  }, [book]);

  const newTestament = books.findIndex((b) => b.id === 'MAT');
  const split = newTestament < 0 ? books.length : newTestament;
  const testaments = [
    { name: 'Old Testament', list: books.slice(0, split) },
    { name: 'New Testament', list: books.slice(split) },
  ].filter((t) => t.list.length > 0);

  const look = (chosen: boolean) =>
    chosen
      ? 'bg-brand-gold text-brand-bg'
      : 'bg-slate-100 dark:bg-slate-800/50 text-brand-light-text dark:text-white hover:bg-slate-200 dark:hover:bg-slate-700';
  const icon = 'w-11 h-11 shrink-0 flex items-center justify-center text-slate-600 dark:text-brand-text-muted hover:text-brand-light-text dark:hover:text-white';

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-end sm:items-center justify-center p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Choose a book and chapter"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
        className="bg-brand-light-surface dark:bg-brand-surface w-full max-w-md rounded-3xl p-5 max-h-[80vh] flex flex-col"
      >
        <div className="flex items-center mb-3">
          {book && (
            <button type="button" onClick={() => setBook(null)} aria-label="Back to all books" className={`${icon} -ml-3`}>
              <ChevronLeft className="w-6 h-6" />
            </button>
          )}
          <h3 className="flex-1 text-brand-light-text dark:text-white font-serif text-xl">{book ? book.name : 'Books'}</h3>
          <button type="button" autoFocus onClick={onClose} aria-label="Close" className={`${icon} -mr-3`}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto scrollbar-hide">
          {book ? (
            <div className="grid grid-cols-5 gap-2">
              {Array.from({ length: book.chapterCount }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => onPick(book, n)}
                  className={`aspect-square rounded-lg flex items-center justify-center text-base font-medium transition-colors ${look(book.id === bookId && n === chapter)}`}
                >
                  {n}
                </button>
              ))}
            </div>
          ) : (
            testaments.map((t) => (
              <section key={t.name} className="mb-5">
                <h4 className="mb-2 text-sm font-medium text-slate-600 dark:text-brand-text-muted">{t.name}</h4>
                <div className="grid grid-cols-2 gap-2">
                  {t.list.map((b) => (
                    <button
                      key={b.id}
                      ref={b.id === bookId ? currentRef : null}
                      type="button"
                      onClick={() => (b.chapterCount === 1 ? onPick(b, 1) : setBook(b))}
                      className={`min-h-11 px-3 rounded-lg text-left text-sm font-medium transition-colors ${look(b.id === bookId)}`}
                    >
                      {b.name}
                    </button>
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
