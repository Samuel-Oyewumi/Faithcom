import { BibleProvider } from './BibleProviderTypes';
import { FreeUseBibleProvider } from './providers/FreeUseBibleProvider';

export const bibleProvider: BibleProvider = new FreeUseBibleProvider();
