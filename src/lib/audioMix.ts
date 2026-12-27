// Background ambience + instrumental mixing for the spoken readings and confessions.
// Live playback: the voice keeps playing through its own <audio> element, and the
// background layers play alongside it through Web Audio (looping, each with its own gain).
// Download: the voice parts and the layers are rendered together with an
// OfflineAudioContext and saved as an MP3 file.
import { stretchVoice } from './stretch';
import { encodeMp3 } from './mp3';
import { unlockAudioElement } from './audioUnlock';
import { getOwnSound, isMp3, isOwnSound } from './ownSounds';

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
  voiceVolume: number; // 0..2, where 1 is the recording's own loudness
}

export const DEFAULT_MIX: MixSettings = { ambience: 'none', ambienceVolume: 0.2, music: 'none', musicVolume: 0.18, voiceVolume: 1 };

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
/** Plays the user's own file. It streams, because a long song decoded whole would fill a phone's memory. */
interface OwnPlayer {
  el: HTMLAudioElement;
  gain: GainNode;
  id: string;
}

/** Turn the voice up or down; the limiter keeps a loud voice from crackling. */
function voiceChain(ctx: BaseAudioContext, volume: number) {
  const gain = ctx.createGain();
  gain.gain.value = volume;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -3;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.1;
  const level = ctx.createGain(); // a compressor adds its own loudness; take it back out
  level.gain.value = 1 / 1.218;
  gain.connect(limiter).connect(level).connect(ctx.destination);
  return gain;
}

class BackgroundPlayer {
  private ctx: AudioContext | null = null;
  private layers: Record<LayerKind, Layer> = { ambience: { id: 'none', token: 0 }, music: { id: 'none', token: 0 } };

  private own: Partial<Record<LayerKind, OwnPlayer>> = {};
  private voices = new WeakMap<HTMLAudioElement, GainNode>();

  /** Set how loud the voice is, leaving the background alone. */
  setVoiceVolume(el: HTMLAudioElement | null, volume: number) {
    if (!el) return;
    if (!this.voices.has(el)) {
      el.volume = Math.min(1, volume);
      // The element does it alone unless it must go above normal, or ignores volume (iPhones do)
      if (Math.abs(el.volume - volume) < 0.01) return;
      this.unlock();
      if (!this.ctx) return;
      const gain = voiceChain(this.ctx, volume);
      this.ctx.createMediaElementSource(el).connect(gain);
      this.voices.set(el, gain);
      el.volume = 1;
    }
    this.voices.get(el)!.gain.setTargetAtTime(volume, this.ctx!.currentTime, 0.05);
  }

  /** Call synchronously inside a tap (before any await) so mobile browsers allow audio. */
  unlock() {
    if (typeof AudioContext === 'undefined') return;
    if (!this.ctx) this.ctx = new AudioContext();
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    for (const kind of ['ambience', 'music'] as const) {
      const made = this.own[kind];
      if (made) {
        if (!made.id) unlockAudioElement(made.el); // the first call may not have been inside a tap
        continue;
      }
      const el = new Audio();
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      this.ctx.createMediaElementSource(el).connect(gain).connect(this.ctx.destination);
      unlockAudioElement(el);
      this.own[kind] = { el, gain, id: '' };
    }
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
    if (layer.gain) {
      layer.gain.gain.cancelScheduledValues(now);
      layer.gain.gain.setTargetAtTime(0, now, 0.15);
      layer.src?.stop(now + 0.8);
    }
    const ownPlayer = this.own[kind]!;
    if (isOwnSound(layer.id)) {
      setTimeout(() => {
        if (!isOwnSound(layer.id)) ownPlayer.el.pause();
      }, 800);
    }
    layer.id = want;
    layer.src = undefined;
    layer.gain = undefined;
    const token = ++layer.token;
    if (isOwnSound(want)) {
      this.playOwn(ctx, layer, ownPlayer, want, volume).catch((e) => console.error('Your sound failed to play', e));
      return;
    }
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

  private async playOwn(ctx: AudioContext, layer: Layer, player: OwnPlayer, id: string, volume: number) {
    const token = layer.token;
    const { blob } = await getOwnSound(id);
    if (token !== layer.token) return; // changed again while loading
    const { el, gain } = player;
    if (player.id !== id) {
      if (el.src.startsWith('blob:')) URL.revokeObjectURL(el.src);
      el.src = URL.createObjectURL(blob);
      el.loop = true;
      player.id = id;
    } // otherwise carry on from where the song was paused
    gain.gain.cancelScheduledValues(ctx.currentTime);
    gain.gain.setTargetAtTime(volume, ctx.currentTime, 0.4);
    layer.gain = gain;
    await el.play();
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
  voiceVolume?: number;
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

  const voiceVolume = o.voiceVolume ?? 1;
  const voiceOut = voiceVolume === 1 ? ctx.destination : voiceChain(ctx, voiceVolume);
  let t = leadIn;
  for (const part of o.parts) {
    const src = ctx.createBufferSource();
    src.buffer = part;
    src.connect(voiceOut);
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

/** A background sound ready for mixing under `seconds` of reading. */
async function loadBed(ctx: DecodeCtx, list: Bed[], id: string, seconds: number): Promise<AudioBuffer | null> {
  if (!isOwnSound(id)) {
    const url = bedUrl(list, id);
    return url ? loadAudio(ctx, url) : null;
  }
  const { blob, duration } = await getOwnSound(id);
  // Unpack only as much of a long MP3 as the reading needs (1 MB spare for cover art)
  const share = (seconds + 30) / duration;
  const needed = isMp3(blob) && share < 1 ? blob.slice(0, Math.ceil(blob.size * share) + 1024 * 1024) : blob;
  return ctx.decodeAudioData(await needed.arrayBuffer());
}

async function audioBufferToMp3(buffer: AudioBuffer, onProgress?: (fraction: number) => void): Promise<Blob> {
  const channels: Float32Array[] = [];
  for (let c = 0; c < buffer.numberOfChannels; c++) channels.push(buffer.getChannelData(c));
  return new Blob(await encodeMp3(channels, buffer.sampleRate, 128, onProgress), { type: 'audio/mpeg' });
}

function atSpeed(voice: AudioBuffer, speed: number): AudioBuffer {
  if (speed === 1) return voice;
  const channels = Array.from({ length: voice.numberOfChannels }, (_, c) => voice.getChannelData(c));
  const changed = stretchVoice(channels, speed, voice.sampleRate);
  const buffer = new AudioBuffer({ numberOfChannels: changed.length, length: changed[0].length, sampleRate: voice.sampleRate });
  changed.forEach((data, c) => buffer.getChannelData(c).set(data));
  return buffer;
}

/** Mix voice clips (data URIs or URLs) with the chosen background and return an MP3 blob. */
export async function buildMixMp3(
  voiceSources: string[],
  gap: number,
  speed: number,
  settings: MixSettings,
  onProgress?: (fraction: number) => void,
): Promise<Blob> {
  const decoder = new OfflineAudioContext(2, 1, 44100);
  const unique = [...new Set(voiceSources)]; // a repeated confession is decoded once
  const decodedParts = new Map(unique.map((src, i) => [src, i]));
  const uniqueBuffers: AudioBuffer[] = [];
  for (const src of unique) {
    uniqueBuffers.push(atSpeed(await loadAudio(decoder, src), speed));
    await new Promise((resolve) => setTimeout(resolve)); // let the screen keep up between clips
  }
  const parts = voiceSources.map((src) => uniqueBuffers[decodedParts.get(src)!]);
  const seconds = parts.reduce((t, b) => t + b.duration + gap, 0);
  const [ambience, music] = await Promise.all([
    loadBed(decoder, AMBIENCE_BEDS, settings.ambience, seconds),
    loadBed(decoder, MUSIC_BEDS, settings.music, seconds),
  ]);
  const rendered = await renderMix({
    parts,
    gap,
    ambience,
    ambienceVolume: settings.ambienceVolume,
    music,
    musicVolume: settings.musicVolume,
    voiceVolume: settings.voiceVolume,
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
