// What the listener searched for, newest first. Kept only in their browser.
const KEY = 'faithcom-search-history';
const LIMIT = 20;

export function getSearchHistory(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((s) => typeof s === 'string') : [];
  } catch {
    return []; // damaged data: start again
  }
}

function save(history: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(history));
  } catch (e) {
    console.error('Could not save the search history', e); // storage full: searching still works
  }
  return history;
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function addSearch(words: string): string[] {
  const clean = words.trim().replace(/\s+/g, ' ');
  if (!clean) return getSearchHistory();
  return save([clean, ...getSearchHistory().filter((s) => !same(s, clean))].slice(0, LIMIT));
}

export const removeSearch = (words: string) => save(getSearchHistory().filter((s) => !same(s, words)));

export function clearSearchHistory() {
  localStorage.removeItem(KEY);
}
