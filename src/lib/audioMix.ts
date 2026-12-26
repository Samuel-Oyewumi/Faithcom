// Background ambience + instrumental mixing for the spoken readings and confessions.
// Live playback: the voice keeps playing through its own <audio> element, and the
// background layers play alongside it through Web Audio (looping, each with its own gain).
// Download: the voice parts and the layers are rendered together with an
// OfflineAudioContext and saved as an MP3 file.
import { encodeMp3 } from './mp3';

export interface Bed {
  id: string;
  label: string;
  url: string | null;
}

export const AMBIENCE_BEDS: Bed[] = [
  { id: 'none', label: 'None', url: null },
  { id: 'rain', label: 'Gentle rain', url: '/ambience/rain.mp3' },
  { id: 'wind', label: 'Soft wind', url: '/ambience/wind.mp3' },
  { id: 'fire', label: 'Crackling fire', url: '/ambience/fire.mp3' },
  { id: 'birds', label: 'Birdsong', url: '/ambience/birds.mp3' },
];

export const MUSIC_BEDS: Bed[] = [
  { id: 'none', label: 'None', url: null },
  { id: 'piano', label: 'Amazing Grace (piano)', url: '/instrumentals/piano.mp3' },
  { id: 'pad', label: 'Warm pad', url: '/instrumentals/pad.mp3' },
  { id: 'eternal-father', label: 'Eternal Father (band)', url: '/instrumentals/eternal-father.mp3' },
];

export interface MixSettings {
  ambience: string;
  ambienceVolume: number; // 0..1
  music: string;
  musicVolume: number; // 0..1
}

export const DEFAULT_MIX: MixSettings = { ambience: 'none', ambienceVolume: 0.2, music: 'none', musicVolume: 0.18 };

const MIX_KEY = 'faithcom-mix';

export function loadMixSettings(): MixSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(MIX_KEY) || 'null');
    if (saved && typeof saved === 'object') return { ...DEFAULT_MIX, ...saved };
  } catch {
    // fall through to defaults
  }
  return { ...DEFAULT_MIX };
}

export function saveMixSettings(s: MixSettings) {
  localStorage.setItem(MIX_KEY, JSON.stringify(s));
}

export const bedUrl = (list: Bed[], id: string) => list.find((b) => b.id === id)?.url ?? null;
export const hasBackground = (s: MixSettings) => s.ambience !== 'none' || s.music !== 'none';

// ---------- Decoding ----------

type DecodeCtx = Pick<BaseAudioContext, 'decodeAudioData'>;
const decoded = new Map<string, Promise<AudioBuffer>>();

/** Fetch and decode an audio URL (asset path or data: URI). Cached by URL. */
export function loadAudio(ctx: DecodeCtx, url: string): Promise<AudioBuffer> {
  let p = decoded.get(url);
  if (!p) {
    p = fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`Could not load ${url}`);
        return r.arrayBuffer();
      })
      .then((data) => ctx.decodeAudioData(data));
    p.catch(() => decoded.delete(url));
    // Voice data URIs are large and unique; only keep the small background assets cached.
    if (!url.startsWith('data:')) decoded.set(url, p);
  }
  return p;
}

// ---------- Live background player ----------

type LayerKind = 'ambience' | 'music';
interface Layer {
  id: string;
  token: number;
  src?: AudioBufferSourceNode;
  gain?: GainNode;
}

class BackgroundPlayer {
  private ctx: AudioContext | null = null;
  private layers: Record<LayerKind, Layer> = { ambience: { id: 'none', token: 0 }, music: { id: 'none', token: 0 } };

  /** Call synchronously inside a tap (before any await) so mobile browsers allow audio. */
  unlock() {
    if (typeof AudioContext === 'undefined') return;
    if (!this.ctx) this.ctx = new AudioContext();
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  /** Bring the background in line with the settings; `playing` false fades everything out. */
  update(settings: MixSettings, playing: boolean) {
    if (playing) this.unlock();
    const ctx = this.ctx;
    if (!ctx) return;
    this.updateLayer(ctx, 'ambience', playing ? settings.ambience : 'none', settings.ambienceVolume, AMBIENCE_BEDS);
    this.updateLayer(ctx, 'music', playing ? settings.music : 'none', settings.musicVolume, MUSIC_BEDS);
  }

  stop() {
    if (this.ctx) this.update(DEFAULT_MIX, false);
  }

  private updateLayer(ctx: AudioContext, kind: LayerKind, want: string, volume: number, list: Bed[]) {
    const layer = this.layers[kind];
    const now = ctx.currentTime;
    if (layer.id === want) {
      layer.gain?.gain.setTargetAtTime(volume, now, 0.1);
      return;
    }
    // Fade out whatever was playing
    if (layer.src && layer.gain) {
      const { src, gain } = layer;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0, now, 0.15);
      src.stop(now + 0.8);
    }
    layer.id = want;
    layer.src = undefined;
    layer.gain = undefined;
    const token = ++layer.token;
    const url = bedUrl(list, want);
    if (!url) return;
    loadAudio(ctx, url)
      .then((buffer) => {
        if (token !== layer.token) return; // changed again while loading
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.loop = true;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0, ctx.currentTime);
        gain.gain.setTargetAtTime(volume, ctx.currentTime, 0.4); // gentle fade in
        src.connect(gain).connect(ctx.destination);
        src.start();
        layer.src = src;
        layer.gain = gain;
      })
      .catch((e) => console.error('Background sound failed to load', e));
  }
}

/** One shared background player for the whole app. */
export const backgroundPlayer = new BackgroundPlayer();

// ---------- Offline mix (download) ----------

export interface RenderOptions {
  /** Voice clips, played one after another. */
  parts: AudioBuffer[];
  /** Silence between parts, in seconds. */
  gap: number;
  ambience: AudioBuffer | null;
  ambienceVolume: number;
  music: AudioBuffer | null;
  musicVolume: number;
  /** Background-only time before the voice starts and after it ends (seconds). */
  leadIn?: number;
  tail?: number;
  sampleRate?: number;
  /** Injectable for tests (e.g. node-web-audio-api); defaults to the browser's. */
  OfflineCtx?: typeof OfflineAudioContext;
}

export async function renderMix(o: RenderOptions): Promise<AudioBuffer> {
  const sampleRate = o.sampleRate ?? 44100;
  const leadIn = o.ambience || o.music ? (o.leadIn ?? 1) : 0;
  const tail = o.ambience || o.music ? (o.tail ?? 2) : 0;
  const voiceLength = o.parts.reduce((t, b) => t + b.duration, 0) + Math.max(0, o.parts.length - 1) * o.gap;
  const duration = leadIn + voiceLength + tail;
  const Ctx = o.OfflineCtx ?? OfflineAudioContext;
  const ctx = new Ctx(2, Math.max(1, Math.ceil(duration * sampleRate)), sampleRate);

  let t = leadIn;
  for (const part of o.parts) {
    const src = ctx.createBufferSource();
    src.buffer = part;
    src.connect(ctx.destination);
    src.start(t);
    t += part.duration + o.gap;
  }

  const addBed = (buffer: AudioBuffer | null, volume: number) => {
    if (!buffer || volume <= 0) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const gain = ctx.createGain();
    const fade = Math.min(1.5, duration / 4);
    gain.gain.setValueAtTime(0, 0);
    gain.gain.linearRampToValueAtTime(volume, fade);
    gain.gain.setValueAtTime(volume, Math.max(fade, duration - fade));
    gain.gain.linearRampToValueAtTime(0, duration);
    src.connect(gain).connect(ctx.destination);
    src.start(0);
  };
  addBed(o.ambience, o.ambienceVolume);
  addBed(o.music, o.musicVolume);

  return ctx.startRendering();
}

async function audioBufferToMp3(buffer: AudioBuffer, onProgress?: (fraction: number) => void): Promise<Blob> {
  const channels: Float32Array[] = [];
  for (let c = 0; c < buffer.numberOfChannels; c++) channels.push(buffer.getChannelData(c));
  return new Blob(await encodeMp3(channels, buffer.sampleRate, 128, onProgress), { type: 'audio/mpeg' });
}

/** Mix voice clips (data URIs or URLs) with the chosen background and return an MP3 blob. */
export async function buildMixMp3(
  voiceSources: string[],
  gap: number,
  settings: MixSettings,
  onProgress?: (fraction: number) => void,
): Promise<Blob> {
  const decoder = new OfflineAudioContext(2, 1, 44100);
  const unique = [...new Set(voiceSources)]; // a repeated confession is decoded once
  const decodedParts = new Map(unique.map((src, i) => [src, i]));
  const uniqueBuffers = await Promise.all(unique.map((src) => loadAudio(decoder, src)));
  const parts = voiceSources.map((src) => uniqueBuffers[decodedParts.get(src)!]);
  const ambUrl = bedUrl(AMBIENCE_BEDS, settings.ambience);
  const musUrl = bedUrl(MUSIC_BEDS, settings.music);
  const [ambience, music] = await Promise.all([
    ambUrl ? loadAudio(decoder, ambUrl) : null,
    musUrl ? loadAudio(decoder, musUrl) : null,
  ]);
  const rendered = await renderMix({
    parts,
    gap,
    ambience,
    ambienceVolume: settings.ambienceVolume,
    music,
    musicVolume: settings.musicVolume,
  });
  return audioBufferToMp3(rendered, onProgress);
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const safeFileName = (s: string) => s.replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'faithcom';
