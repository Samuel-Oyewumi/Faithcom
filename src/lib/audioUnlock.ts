// iOS Safari (and some Android browsers) only allow audio to start from inside a tap.
// When the real audio has to be downloaded first, the tap is "used up" by the time it
// arrives and play() is rejected. Starting a short silent clip synchronously inside the
// tap unlocks the <audio> element, so the real audio set on it later is allowed to play.

const SILENT_WAV = (() => {
  const sampleRate = 8000;
  const samples = 800; // 0.1 s of silence
  const buffer = new ArrayBuffer(44 + samples * 2);
  const view = new DataView(buffer);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + samples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // fmt chunk size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, 'data');
  view.setUint32(40, samples * 2, true); // samples are already zero
  let binary = '';
  new Uint8Array(buffer).forEach((b) => (binary += String.fromCharCode(b)));
  return `data:audio/wav;base64,${btoa(binary)}`;
})();

/** Call synchronously inside a tap/click handler, before any await. */
export function unlockAudioElement(audio: HTMLAudioElement | null) {
  if (!audio) return;
  audio.src = SILENT_WAV;
  audio.play().catch(() => {
    // Interrupted when the real audio replaces it: expected and harmless.
  });
}

/** True while the element is only playing the silent unlock clip. */
export function isUnlockClip(audio: HTMLAudioElement | null) {
  return !!audio && audio.src === SILENT_WAV;
}
