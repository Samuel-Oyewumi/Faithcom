import type { BibleVersion } from './BibleProviderTypes';

export const BIBLE_VERSIONS: BibleVersion[] = [
  { id: 'BSB', abbreviation: 'BSB', name: 'Berean Standard Bible' },
  { id: 'eng_kjv', abbreviation: 'KJV', name: 'King James Version' },
  { id: 'ENGWEBP', abbreviation: 'WEB', name: 'World English Bible' },
];

const KEY = 'faithcom-bible-version';

/** The Bible the listener chose. Reading, search and the daily verse all use it. */
export function getBibleVersion(): BibleVersion {
  const saved = localStorage.getItem(KEY);
  return BIBLE_VERSIONS.find((v) => v.id === saved) ?? BIBLE_VERSIONS[0];
}

export const saveBibleVersion = (id: string) => localStorage.setItem(KEY, id);
