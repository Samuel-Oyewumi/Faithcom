/**
 * Make a voice slower or faster without changing how high or low it sounds, as the player does
 * (WSOLA): short overlapping pieces are laid closer together or further apart, each one nudged
 * to where its wave lines up with the piece before it.
 */
export function stretchVoice(channels: Float32Array[], speed: number, sampleRate: number): Float32Array[] {
  const length = channels[0]?.length ?? 0;
  if (speed === 1 || !length) return channels;

  const hop = Math.round(sampleRate * 0.02); // pieces are two hops long and overlap by one
  const reach = Math.round(sampleRate * 0.012); // a full wave of a deep voice
  const outLength = Math.round(length / speed);
  const out = channels.map(() => new Float32Array(outLength));

  let mono = channels[0];
  if (channels.length > 1) {
    mono = new Float32Array(length);
    for (const c of channels) for (let i = 0; i < length; i++) mono[i] += c[i] / channels.length;
  }

  /** How well the wave at `at` continues the one at `from`. */
  const match = (at: number, from: number, step: number) => {
    let sum = 0;
    let energy = 1e-9;
    for (let i = 0; i < hop; i += step) {
      const x = mono[at + i] ?? 0;
      sum += x * (mono[from + i] ?? 0);
      energy += x * x;
    }
    return sum / Math.sqrt(energy);
  };

  let position = 0;
  for (let k = 0; k * hop < outLength; k++) {
    if (k > 0) {
      const target = Math.round(k * hop * speed);
      const natural = position + hop; // what followed the last piece in the recording
      let best = target;
      let bestScore = -Infinity;
      const consider = (at: number, step: number) => {
        if (at < 0) return;
        const score = match(at, natural, step);
        if (score > bestScore) {
          bestScore = score;
          best = at;
        }
      };
      for (let d = -reach; d <= reach; d += 4) consider(target + d, 4);
      const coarse = best;
      bestScore = -Infinity;
      for (let d = -4; d <= 4; d++) consider(coarse + d, 1);
      position = best;
    }
    const start = k * hop;
    for (let i = 0; i < 2 * hop && start + i < outLength; i++) {
      const weight = k === 0 && i < hop ? 1 : 0.5 - 0.5 * Math.cos((Math.PI * i) / hop);
      for (let c = 0; c < channels.length; c++) out[c][start + i] += weight * (channels[c][position + i] ?? 0);
    }
  }
  return out;
}
