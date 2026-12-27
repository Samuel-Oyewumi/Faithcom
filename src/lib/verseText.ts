/**
 * Join the pieces of a verse into plain text. The API splits a verse wherever there is a
 * footnote, a line of poetry or the words of Jesus, and its ready-joined "simple" format
 * leaves out the spaces ("Ido not give"), which the voice then reads wrongly.
 */
export function verseText(parts: unknown[]): string {
  let out = '';
  for (const part of parts as (string | { text?: string; poem?: number; lineBreak?: boolean })[]) {
    if (typeof part !== 'string' && part.lineBreak) {
      out += '\n';
      continue;
    }
    const text = (typeof part === 'string' ? part : part.text)?.trim(); // footnotes and headings have none
    if (!text) continue;
    const newLine = typeof part !== 'string' && part.poem;
    const joined = /^[,.;:!?’”)\]—]/.test(text) || /[“‘(\[—]$/.test(out);
    if (out && !/\s$/.test(out)) out += newLine ? '\n' : joined ? '' : ' ';
    out += text;
  }
  return out.trim();
}
