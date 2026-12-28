import { ReactNode } from 'react';
import { useBack } from '../lib/back';

interface BottomSheetProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** Settings that slide up over the page and go away again with Done, a tap outside, or Escape. */
export function BottomSheet({ title, onClose, children }: BottomSheetProps) {
  useBack(true, onClose);
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]" onClick={onClose} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="bottom-sheet w-full max-w-sm max-h-[70vh] overflow-y-auto scrollbar-hide rounded-3xl bg-brand-light-surface dark:bg-brand-surface px-5 pt-2 pb-5"
      >
        <div className="flex items-center justify-between mb-1">
          <h2 className="font-serif text-xl text-brand-light-text dark:text-white">{title}</h2>
          <button type="button" autoFocus onClick={onClose} className="min-h-11 -mr-2 px-2 text-sm font-medium text-brand-light-text dark:text-brand-gold">
            Done
          </button>
        </div>
        {/* The panels draw a line above themselves for when they sit inside a card */}
        <div className="[&>:first-child]:mt-0 [&>:first-child]:pt-0 [&>:first-child]:border-t-0">{children}</div>
      </div>
    </div>
  );
}
