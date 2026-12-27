// How the voice should deliver the text. Fish Audio's S3/S2 models follow [square bracket]
// directions inside the text without speaking them:
// https://docs.fish.audio/developer-guide/core-features/emotions

export const VOICE_STYLES = [
  { id: 'meditative', label: 'Meditative' },
  { id: 'natural', label: 'Natural' },
  { id: 'bold', label: 'Bold' },
] as const;
export type VoiceStyle = (typeof VOICE_STYLES)[number]['id'];

export const asVoiceStyle = (value: unknown): VoiceStyle =>
  VOICE_STYLES.find((s) => s.id === value)?.id ?? 'meditative';

const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length;
const MAX_BREAKS = 2; // Fish recommends at most three cues per sentence: the tone plus two breaks

/** Add [break] at the most natural resting points of one sentence. */
function addBreaks(sentence: string): string {
  const points: { at: number; strong: boolean }[] = [];
  let from = 0;
  for (const m of sentence.matchAll(/[;:,\u2014]/g)) {
    const at = m.index + 1;
    const next = sentence[at] ?? '';
    if (!next || (m[0] !== '\u2014' && !/\s/.test(next))) continue; // end of text, 3:16 or 1,000
    const strong = m[0] !== ',';
    // Short comma phrases ("Yea, ...") would sound chopped up
    if (!strong && (wordCount(sentence.slice(from, at)) < 4 || wordCount(sentence.slice(at)) < 3)) continue;
    points.push({ at, strong });
    from = at;
  }
  const chosen = [...points].sort((a, b) => Number(b.strong) - Number(a.strong) || a.at - b.at).slice(0, MAX_BREAKS);
  let out = sentence;
  for (const { at } of chosen.sort((a, b) => b.at - a.at)) {
    out = `${out.slice(0, at)} [break] ${out.slice(at).trimStart()}`;
  }
  return out;
}

/** Text to send to Fish Audio for the chosen delivery. The spoken words never change. */
export function directText(text: string, style: VoiceStyle): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (style === 'natural' || !clean) return clean;
  const sentences = clean.split(/(?<=[.!?]["'\u201d\u2019]*)\s+/);
  if (style === 'bold') {
    return sentences.map((s) => `[confident, declaring with conviction] ${s}`).join(' [break] ');
  }
  return sentences.map((s) => `[calm, slow and reverent, like a quiet prayer] ${addBreaks(s)}`).join(' [long-break] ');
}
