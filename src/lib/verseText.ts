type Part = string | { text?: string; poem?: number; lineBreak?: boolean; descriptive?: boolean };

const isTitle = (part: Part) => typeof part !== 'string' && !!part.descriptive;

/**
 * Split "A Psalm of David." and the like from the words of the verse: it labels the psalm and is
 * not part of the reading. Only in Psalms and Habakkuk's song; the API also marks the opening of
 * Zechariah 12, which is scripture and must stay.
 */
export function splitTitle(bookId: string, parts: unknown[]): { title: string; text: string } {
  const all = parts as Part[];
  if (bookId !== 'PSA' && bookId !== 'HAB') return { title: '', text: verseText(all) };
  return { title: verseText(all.filter(isTitle)), text: verseText(all.filter((p) => !isTitle(p))) };
}

/**
 * Join the pieces of a verse into plain text. The API splits a verse wherever there is a
 * footnote, a line of poetry or the words of Jesus, and its ready-joined "simple" format
 * leaves out the spaces ("Ido not give"), which the voice then reads wrongly. The King James
 * text also carries paragraph marks and joined letters ("Cæsar").
 */
export function verseText(parts: unknown[]): string {
  let out = '';
  for (const part of parts as Part[]) {
    if (typeof part !== 'string' && part.lineBreak) {
      out += '\n';
      continue;
    }
    const text = (typeof part === 'string' ? part : part.text)?.replace(/¶/g, '').replace(/æ/g, 'ae').replace(/Æ/g, 'Ae').trim(); // footnotes and headings have none
    if (!text) continue;
    const newLine = typeof part !== 'string' && part.poem;
    const joined = /^[,.;:!?’”)\]—]/.test(text) || /[“‘(\[—]$/.test(out);
    if (out && !/\s$/.test(out)) out += newLine ? '\n' : joined ? '' : ' ';
    out += text;
  }
  return out.trim();
}
