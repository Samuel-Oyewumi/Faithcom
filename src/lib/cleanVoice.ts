// Tidies a voice recording before it is cloned, and each reading before it is played. The cloned voice copies everything it is given,
// so a knock on the table in the recording comes back as knocks in every reading.

const FRAME_S = 0.01;
const JOIN = 6; // frames of quiet inside a word ("st-op") that do not end it
const KNOCK_MAX = 11; // a knock is shorter than this many frames; spoken words are longer
const THUMP_MAX = 28; // a thump may ring on for longer, but it starts at its loudest and only dies away
const KNOCK_APART = 14; // ... and stands by itself, with this much quiet on both sides
const KNOCK_LEVEL = 0.15; // quieter than this next to the voice, or hardly above the room, may be part of a word: leave it
const PAUSE_GAIN = 0.2; // room noise between phrases is turned down, not cut dead
const EDGE = 4; // frames kept around speech so soft beginnings and endings survive

/** Remove rumble below the voice, which is most of a bump on a desk or phone. */
function removeRumble(samples: Float32Array, sampleRate: number): Float32Array {
  const w = (2 * Math.PI * 75) / sampleRate;
  const alpha = Math.sin(w) / Math.SQRT2;
  const cos = Math.cos(w);
  const a0 = 1 + alpha;
  const b0 = (1 + cos) / 2 / a0;
  const a1 = (-2 * cos) / a0;
  const a2 = (1 - alpha) / a0;
  const out = new Float32Array(samples.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < samples.length; i++) {
    const x = samples[i];
    const y = b0 * (x - 2 * x1 + x2) - a1 * y1 - a2 * y2;
    out[i] = y;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
  }
  return out;
}

/** Loudest at once, then nothing but fading: no spoken word does that. */
function isThump(levels: Float32Array): boolean {
  if (levels.length >= THUMP_MAX) return false;
  const top = levels.indexOf(levels.reduce((a, b) => Math.max(a, b), 0));
  const third = Math.ceil(levels.length / 3);
  const sum = (from: number, to?: number) => levels.subarray(from, to).reduce((a, b) => a + b * b, 0);
  return top <= 2 && sum(third) < sum(0, third) * 0.12;
}

export interface CleanResult {
  samples: Float32Array;
  /** Knocks taken out of the pauses. One that lands on top of a word cannot be removed. */
  knocks: number;
}

export function cleanVoice(input: Float32Array, sampleRate: number): CleanResult {
  const samples = removeRumble(input, sampleRate);
  const size = Math.round(sampleRate * FRAME_S);
  const count = Math.floor(samples.length / size);
  if (count < 50) return { samples, knocks: 0 };

  const level = new Float32Array(count);
  for (let f = 0; f < count; f++) {
    let sum = 0;
    for (let i = f * size; i < (f + 1) * size; i++) sum += samples[i] * samples[i];
    level[f] = Math.sqrt(sum / size);
  }
  const sorted = Float32Array.from(level).sort();
  const speech = sorted[Math.floor(count * 0.9)];
  const room = sorted[Math.floor(count * 0.1)];
  const threshold = Math.max(speech * 0.05, Math.min(room * 2.5, speech * 0.2));

  // Stretches of sound, joined across the tiny gaps inside words
  const runs: { from: number; to: number }[] = [];
  for (let f = 0; f < count; f++) {
    if (level[f] <= threshold) continue;
    const last = runs[runs.length - 1];
    if (last && f - last.to <= JOIN) last.to = f + 1;
    else runs.push({ from: f, to: f + 1 });
  }

  let knocks = 0;
  const keep = new Uint8Array(count);
  runs.forEach((run, i) => {
    const before = run.from - (runs[i - 1]?.to ?? -KNOCK_APART);
    const after = (runs[i + 1]?.from ?? count + KNOCK_APART) - run.to;
    const loudest = level.subarray(run.from, run.to).reduce((a, b) => Math.max(a, b), 0);
    if ((run.to - run.from < KNOCK_MAX || isThump(level.subarray(run.from, run.to))) && before >= KNOCK_APART && after >= KNOCK_APART && loudest > Math.max(speech * KNOCK_LEVEL, threshold * 2)) {
      knocks++;
      keep.fill(2, Math.max(0, run.from - 1), Math.min(count, run.to + 2));
    } else {
      for (let f = Math.max(0, run.from - EDGE); f < Math.min(count, run.to + EDGE); f++) if (keep[f] !== 2) keep[f] = 1;
    }
  });

  // Move smoothly between the levels so that the changes cannot be heard
  const glide = 1 - Math.exp(-1 / (sampleRate * 0.004));
  let gain = 1;
  for (let i = 0; i < samples.length; i++) {
    // Look slightly ahead so the level is already right when a word or knock begins
    const f = Math.min(count - 1, Math.floor((i + size) / size));
    const target = keep[f] === 1 ? 1 : keep[f] === 2 ? 0 : PAUSE_GAIN;
    gain += (target - gain) * glide;
    samples[i] *= gain;
  }
  return { samples, knocks };
}
