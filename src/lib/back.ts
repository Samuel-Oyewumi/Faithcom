import { useEffect, useRef } from 'react';

// Whatever is open, in the order it was opened. The phone's back button closes the last one first.
const open: { current: () => void }[] = [];

/** While `active`, the phone's back button does this instead of going to the previous page. */
export function useBack(active: boolean, onBack: () => void) {
  const latest = useRef(onBack);
  latest.current = onBack;
  useEffect(() => {
    if (!active) return;
    open.push(latest);
    return () => {
      open.splice(open.indexOf(latest), 1);
    };
  }, [active]);
}

/** Closes what was opened last. False when nothing is open. */
export function closeLast(): boolean {
  const last = open[open.length - 1];
  last?.current();
  return last !== undefined;
}

/** The pages to go back through after moving to `next`. Home starts afresh, and a page is never listed twice. */
export function visit<T extends string>(pages: T[], next: T): T[] {
  if (next === 'home') return [next];
  const at = pages.indexOf(next);
  return at >= 0 ? pages.slice(0, at + 1) : [...pages, next];
}

declare global {
  interface Window {
    /** Called by the Android app (MainActivity.java). False means there is nothing to go back to. */
    faithcomBack?: () => boolean;
  }
}
