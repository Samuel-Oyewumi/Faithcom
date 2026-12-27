// Words the listener wants the voice to lean on, remembered for each verse of each Bible.
const KEY = 'faithcom-stress';
export const MAX_STRESSED = 3; // Fish Audio advises few cues; stressing everything stresses nothing

/** The verse's words, in the numbering used for stress. */
export const wordsIn = (text: string) => text.trim().split(/\s+/);

/** Add or remove a word. Unchanged when the verse already has as many as it can take. */
export function toggleWord(stressed: number[], word: number): number[] {
  if (stressed.includes(word)) return stressed.filter((w) => w !== word);
  return stressed.length >= MAX_STRESSED ? stressed : [...stressed, word].sort((a, b) => a - b);
}

export type StressMap = Record<string, number[]>;

export function loadStress(): StressMap {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  } catch {
    return {};
  }
}

export const saveStress = (map: StressMap) => localStorage.setItem(KEY, JSON.stringify(map));
