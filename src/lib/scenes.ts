// Moving scenes for the Watch view. They are drawn by the graphics card as they play, so there
// are no video files to download and they never visibly loop.

import { Motion, STORY_SHADER } from './motion';

export type Scene = 'night' | 'rain' | 'wind' | 'fire' | 'dawn';

const EVERY: Scene[] = ['night', 'dawn', 'wind', 'rain', 'fire'];
const VERSES_EACH = 2; // long enough to settle into a picture, short enough that it does not stand still

export interface Picture {
  scene: Scene;
  /** Which of the many landscapes this scene can draw. */
  view: number;
  /** A photograph that suits the words. The drawn scene stands in if it cannot be loaded. */
  photo?: Photo;
  weather?: 'rain' | 'wind';
}

export interface Photo {
  url: string;
  /** Used when a verse says one of these. */
  words: RegExp;
  /** Width divided by height. */
  shape: number;
  // Heights in the photo run from 0 at its foot to 1 at its top
  /** Bottom and top of the water, so that it can move. */
  water?: [number, number];
  /** Where mist or cloud drifts. */
  mist?: number;
  /** Where the sky begins. */
  sky: number;
  /** How bright the sky is, at least, so that lightning stays behind hills and trees. */
  skyLight?: number;
  night?: boolean;
  /** Cannot be shown in the rain. */
  dry?: boolean;
  /** No weather, and in the rain or wind only when the words ask for it. */
  indoors?: boolean;
  /** A drawn story picture, and how it moves. */
  motion?: Motion;
  /** A small flame that flickers, measured from the left and the foot. */
  flame?: [number, number];
}

const TALL = 756 / 1344;

const photo = (name: string, words: RegExp, rest: Omit<Photo, 'url' | 'words' | 'shape'>): Photo => ({ url: `/watch/${name}.jpg`, words, shape: TALL, ...rest });

export const PHOTOS: Photo[] = [
  photo('green-pasture', /\b(shepherds?|sheep|flocks?|lambs?|pastures?|grass|fields?)\b/i, { mist: 0.83, sky: 0.86 }),
  photo('still-water', /\b(waters?|rivers?|streams?|lake|thirst\w*)\b/i, { water: [0.3, 0.655], mist: 0.685, sky: 0.705 }),
  photo('dark-valley', /\b(valleys?|shadow|death|afraid|fear not)\b/i, { sky: 0.63, skyLight: 0.3 }),
  photo('table', /\b(tables?|bread|cup|feasts?|wine|supper|eat|hungry)\b/i, { sky: 1, indoors: true }),
  photo('mountain', /\b(mountains?|hills?|rock|fortress|refuge|stronghold)\b/i, { mist: 0.65, sky: 0.7 }),
  photo('lamp', /\b(lamps?|lampstands?|candles?|candlesticks?|oil|flame)\b/i, { sky: 1, indoors: true, flame: [0.426, 0.222] }),
  photo('stone-gate', /\b(gates?|walls?|city|house|temple|jerusalem|zion|doors?|courts?)\b/i, { sky: 0.5, skyLight: 0.5 }),
  photo('night-sky', /\b(stars?|moon|night|darkness|heavens)\b/i, { sky: 0.36, night: true, dry: true }),
  photo('harvest', /\b(harvest|wheat|grain|barley|corn|reap\w*|sow\w*|seeds?)\b/i, { sky: 0.87, skyLight: 0.5 }),
  photo('storm-sea', /\b(seas?|storms?|tempest|waves?|deep|floods?|ships?|boat)\b/i, { water: [0, 0.602], sky: 0.61, skyLight: 0 }),
  photo('olive-tree', /\b(olives?|vines?|vineyards?|branch|branches|trees?|fruits?|roots?|planted)\b/i, { sky: 0.65, skyLight: 0.58 }),
  photo('sunrise', /\b(sun|sunrise|morning|dawn|light|shine|shining)\b/i, { mist: 0.61, sky: 0.67, dry: true }),
  photo('forest-path', /\b(rain|showers?|dew|paths?|forest|walk)\b/i, { mist: 0.62, sky: 1 }),
  photo('desert', /\b(desert|wilderness|sand|dust)\b/i, { sky: 0.77, dry: true }),
];

/**
 * Follows the words verse by verse. Between them a picture stays for two verses and then the next one
 * comes, and a word that keeps coming back does not hold its picture for longer than three.
 */
function photoFor(ambience: string, chapter: number, verseIndex: number, verses: { text: string }[]): Photo {
  const wet = ambience === 'rain';
  const usable = PHOTOS.filter((p) => !(wet && p.dry) && !(ambience === 'birds' && p.night));
  const after = (n: number): number => {
    const next = (n + 1) % usable.length;
    return usable[next].indoors && (wet || ambience === 'wind') ? after(next) : next;
  };
  let at = after(chapter % usable.length);
  let held = 0;
  for (let i = 0; i <= verseIndex; i++) {
    const text = verses[i]?.text ?? '';
    const suits = usable.flatMap((p, n) => (p.words.test(text) ? [n] : []));
    const stays = held < (suits.length ? VERSES_EACH + 1 : VERSES_EACH);
    const next = suits.find((n) => i === 0 || n !== at) ?? (i === 0 || stays ? at : after(at));
    held = next === at ? held + 1 : 1;
    at = next;
  }
  return usable[at];
}

/**
 * The picture for a verse: its story picture if there is one, or else a photograph, with the drawn scene
 * to use if that cannot be loaded. The fire is always drawn.
 */
export function pictureFor(ambience: string, chapter: number, verseIndex: number, verses: { text: string }[] = [], story?: { url: string; motion: Motion }): Picture {
  const drawn = drawnFor(ambience, chapter, verseIndex);
  if (story) return { ...drawn, photo: { ...story, words: /$^/, shape: TALL, sky: 1 } }; // it has its own weather
  if (ambience === 'fire') return drawn;
  const photo = photoFor(ambience, chapter, verseIndex, verses);
  return { ...drawn, photo, weather: !photo.indoors && (ambience === 'rain' || ambience === 'wind') ? ambience : undefined };
}

function drawnFor(ambience: string, chapter: number, verseIndex: number): Picture {
  const view = chapter + Math.floor(verseIndex / VERSES_EACH);
  if (ambience === 'rain' || ambience === 'wind' || ambience === 'fire') return { scene: ambience, view };
  if (ambience === 'birds') return { scene: 'dawn', view };
  return { scene: EVERY[view % EVERY.length], view };
}

export const VERTEX = 'attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }';

// uv runs 0..1 from the bottom left; p has the same height but keeps shapes round on any screen
const COMMON = `
precision highp float;
uniform vec2 uSize; uniform float uTime; uniform float uFade; uniform float uView;
float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ns(vec2 p) {
  p += uView * 17.3; // other hills, clouds and flames for every view
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * ns(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return s; }
float below(float edge, float y) { return smoothstep(0.0, 0.004, edge - y); }
`;

// Lightning is one soft strike with a weaker echo every nine seconds. Keep it that slow: more than
// three flashes in a second can set off a seizure. With reduced motion (time held at 20) there is none.
const STORM = `
float jag(float y, float n) { return (ns(vec2(y * 7.0, n)) - 0.5) * 0.17 + (ns(vec2(y * 24.0, n + 4.0)) - 0.5) * 0.05 + (ns(vec2(y * 80.0, n + 9.0)) - 0.5) * 0.014; }
float pulse(float t) { return smoothstep(0.0, 0.07, t) * exp(-max(t, 0.0) * 3.2); }
float strike(out float n, out float at) {
  n = floor(uTime / 9.0);
  at = (h1(n + 3.0) - 0.5) * 0.36;
  float t = mod(uTime, 9.0) - 2.0 - 3.0 * h1(n + 1.0);
  return pulse(t) + 0.45 * pulse(t - 0.5);
}
vec3 bolts(vec2 uv, vec2 p, float n, float at, float flash) {
  float bolt = abs(p.x - at - jag(uv.y, n)), fork = 0.62 + 0.14 * h1(n + 6.0), down = fork - uv.y;
  float lean = h1(n + 8.0) < 0.5 ? -1.0 : 1.0;
  float arm = abs(p.x - at - jag(fork, n) - lean * down * 0.45 - (jag(uv.y, n + 20.0) - jag(fork, n + 20.0)) * 0.6);
  float armOn = step(0.0, down) * (1.0 - smoothstep(0.08, 0.24, down));
  float core = 1.0 - smoothstep(0.0010, 0.0034, bolt) + (1.0 - smoothstep(0.0005, 0.0024, arm)) * armOn * 0.7;
  return vec3(0.86, 0.90, 1.0) * core * min(1.0, flash * 1.5) + vec3(0.36, 0.42, 0.75) * (exp(-bolt * 60.0) + exp(-arm * 80.0) * armOn * 0.5) * flash * 0.55;
}
vec3 leaves(vec3 c, vec2 p) {
  for (int i = 0; i < 16; i++) {
    float k = float(i), r = h1(k + 51.0), go = uTime * (0.10 + r * 0.09) + h1(k + 61.0);
    float x = fract(go) * 1.1 - 0.55, a = uTime * (1.6 + r * 2.0) + k;
    vec2 q = p - vec2(x, 0.16 + 0.62 * h1(k + 71.0 + floor(go)) + 0.035 * sin(uTime * 1.3 + k * 2.0) + 0.02 * sin(x * 13.0));
    q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q / (0.008 + 0.008 * r);
    float leaf = 1.0 - smoothstep(0.75, 1.0, abs(q.x) * 0.8 + q.y * q.y * (2.0 + 5.0 * abs(sin(a * 0.7))));
    c = mix(c, mix(vec3(0.72, 0.38, 0.16), vec3(0.36, 0.20, 0.13), r), leaf * 0.9);
  }
  return c;
}
vec3 shooting(vec2 p) {
  float turn = floor(uTime / 8.0), secs = mod(uTime, 8.0); // a shooting star every eight seconds
  vec2 dir = vec2(-0.942, -0.335), rel = p - vec2(h1(turn) * 0.5 - 0.05, 0.70 + 0.2 * h1(turn + 5.0)) - dir * secs * 0.5;
  float tail = -dot(rel, dir), off = abs(dot(rel, vec2(-dir.y, dir.x)));
  return vec3(0.95, 0.95, 1.0) * smoothstep(0.0, 0.008, tail) * (1.0 - smoothstep(0.0, 0.15, tail)) * (1.0 - smoothstep(0.0, 0.003, off)) * (1.0 - smoothstep(0.5, 1.1, secs));
}
vec3 drops(vec2 uv, vec2 p) {
  vec3 c = vec3(0.0);
  for (int l = 0; l < 3; l++) {
    float k = float(l), s = 1.0 + k * 0.7;
    vec2 q = vec2((p.x + uv.y * 0.05) * 34.0 * s, uv.y * 1.3 * s);
    float r = h1(floor(q.x) + k * 57.0), y = fract(q.y + uTime * (1.5 + r * 0.7) + r * 10.0);
    float drop = smoothstep(0.0, 0.01, y) * (1.0 - smoothstep(0.01, 0.17, y)) * (1.0 - smoothstep(0.02, 0.11, abs(fract(q.x) - 0.5)));
    c += vec3(0.60, 0.72, 0.82) * drop * step(0.4, r) * 0.24 / s;
  }
  return c;
}
`;

/** A photograph with a slow camera, moving water, drifting mist and, when it rains, a storm. */
const PHOTO = `
uniform sampler2D uPhoto; uniform float uShape; uniform vec2 uWater; uniform float uMist; uniform float uSky; uniform float uSkyLight; uniform vec2 uFlame; uniform float uNight; uniform float uRain; uniform float uWind;
vec3 scene(vec2 uv, vec2 p) {
  vec2 q = uv - 0.5; float s = uSize.x / uSize.y;
  if (s < uShape) q.x *= s / uShape; else q.y *= uShape / s;
  q = q * (0.95 - 0.08 * (0.5 - 0.5 * cos(uTime * 0.06))) + 0.5 + vec2(0.02 * sin(uTime * 0.045), 0.0);
  float flicker = 0.0;
  if (uFlame.y > 0.0) {
    float near = length((q - uFlame) * vec2(uShape, 1.0));
    q.x += (ns(vec2(uTime * 3.0, q.y * 18.0)) - 0.5) * 0.016 * smoothstep(0.0, 0.03, q.y - uFlame.y) * exp(-near * 30.0);
    flicker = (0.6 * ns(vec2(uTime * 2.4, 1.0)) + 0.4 * ns(vec2(uTime * 6.0, 5.0)) - 0.5) * exp(-near * 2.6);
  }
  float d = max(0.0, uWater.y - q.y);
  float wet = smoothstep(uWater.x, uWater.x + 0.08, q.y) * (1.0 - smoothstep(uWater.y - 0.02, uWater.y - 0.004, q.y));
  wet *= step(0.001, uWater.y);
  float wave = ns(vec2(q.x * 9.0, d * 80.0 / (1.0 + d * 5.0) - uTime * 0.6)) + 0.6 * ns(vec2(q.x * 21.0 + uTime * 0.2, d * 170.0 / (1.0 + d * 6.0) - uTime * 0.9)) - 0.8;
  vec3 plain = texture2D(uPhoto, q).rgb;
  vec3 c = texture2D(uPhoto, q + vec2(0.4, 1.0) * wave * wet * (0.004 + 0.03 * d)).rgb * (1.0 + 0.16 * wave * wet) * (1.0 + 0.55 * flicker);
  float mist = smoothstep(0.35, 0.8, fbm(vec2(q.x * 2.4 - uTime * 0.03, q.y * 7.0 + uTime * 0.01)));
  c = mix(c, vec3(0.68, 0.71, 0.70), mist * exp(-abs(q.y - uMist) * 13.0) * 0.42 * step(0.001, uMist));
  if (uNight > 0.5) {
    float star = smoothstep(0.22, 0.5, dot(plain, vec3(0.3, 0.6, 0.1))) * step(uSky, q.y);
    c *= 1.0 + star * 1.1 * sin(uTime * (1.0 + 2.5 * h2(floor(q * 90.0))) + 40.0 * h2(floor(q * 90.0) + 7.0));
    c += shooting(p) * step(uSky + 0.03, q.y);
  }
  if (uRain > 0.5) {
    c = mix(vec3(dot(c, vec3(0.3, 0.6, 0.1))), c, 0.65) * vec3(0.42, 0.48, 0.58);
    float n, at, flash = strike(n, at);
    if (flash > 0.004) {
      float sky = smoothstep(uSkyLight, uSkyLight + 0.12, dot(plain, vec3(0.3, 0.6, 0.1)) + 0.12 * step(uSkyLight, 0.001)) * step(uSky, q.y); // behind the hills
      c = c * (1.0 + 0.55 * flash) + vec3(0.05, 0.06, 0.11) * flash;
      c += bolts(uv, p, n, at, flash) * sky + vec3(0.30, 0.36, 0.52) * flash * wet * exp(-abs(p.x - at + wave * 0.05) * 11.0) * 0.4;
    }
    c += drops(uv, p);
  }
  if (uWind > 0.5) c = leaves(c, p);
  return c;
}`;

const MAIN = `
void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  float side = mod(uView, 2.0) < 0.5 ? 1.0 : -1.0; // the moon or lamp changes sides
  vec3 c = scene(uv, vec2((uv.x - 0.5) * side * uSize.x / uSize.y, uv.y));
  c += (h2(gl_FragCoord.xy) - 0.5) / 170.0; // fine grain, so dark skies do not show bands
  gl_FragColor = vec4(c * uFade, 1.0);
}`;

const BODY: Record<Scene, string> = {
  night: `
vec3 scene(vec2 uv, vec2 p) {
  vec3 c = mix(vec3(0.11, 0.12, 0.26), vec3(0.015, 0.02, 0.07), smoothstep(0.1, 0.9, uv.y));
  float q = (p.x * 0.8 + uv.y - 0.7) * 2.4;
  float m = fbm(p * 3.0 + vec2(uTime * 0.035, uTime * 0.012));
  c += vec3(0.24, 0.19, 0.40) * exp(-q * q) * m * m * 1.6;
  for (int l = 0; l < 2; l++) {
    float k = float(l);
    vec2 g = p * (26.0 + k * 24.0) + vec2(uTime * 0.012 * (k + 1.0), k * 9.0);
    vec2 id = floor(g); float r = h2(id);
    vec2 o = (vec2(h1(r * 91.0), h1(r * 37.0)) - 0.5) * 0.6;
    float glow = 1.0 - smoothstep(0.0, 0.13, length(fract(g) - 0.5 - o));
    c += vec3(0.95, 0.93, 1.0) * glow * step(0.8, r) * (r - 0.75) * 4.0 * (0.6 + 0.4 * sin(uTime * (0.4 + r * 1.6) + r * 60.0));
  }
  c += shooting(p);
  float d = length(p - vec2(0.12, 0.82));
  c += vec3(0.55, 0.55, 0.70) * exp(-d * 9.0) * 0.45;
  c = mix(c, vec3(0.93, 0.91, 0.84) * (0.86 + 0.14 * ns(p * 60.0)), 1.0 - smoothstep(0.030, 0.034, d));
  c = mix(c, vec3(0.055, 0.06, 0.14), below(0.17 + 0.16 * fbm(vec2(p.x * 2.4, 3.0)), uv.y));
  c += vec3(0.10, 0.11, 0.20) * exp(-abs(uv.y - 0.19) * 22.0) * fbm(vec2(p.x * 2.0 - uTime * 0.09, uv.y * 7.0)) * 1.5;
  c = mix(c, vec3(0.015, 0.018, 0.05), below(0.06 + 0.15 * fbm(vec2(p.x * 3.2 + 7.0, 1.0)), uv.y));
  for (int i = 0; i < 9; i++) {
    float k = float(i), r = h1(k + 21.0);
    vec2 at = vec2((h1(k + 31.0) - 0.5) * 0.44 + 0.05 * sin(uTime * (0.2 + r * 0.2) + k * 2.0), 0.15 + 0.22 * h1(k + 41.0) + 0.025 * sin(uTime * (0.3 + r * 0.3) + k));
    float e = length(p - at), lit = smoothstep(-0.3, 0.8, sin(uTime * (0.5 + r * 0.5) + k * 1.9));
    c += vec3(0.85, 0.80, 0.30) * lit * ((1.0 - smoothstep(0.0015, 0.0045, e)) + 0.55 * exp(-e * 75.0));
  }
  return c;
}`,
  rain: `
vec3 scene(vec2 uv, vec2 p) {
  float hz = 0.30, d = hz - uv.y;
  vec3 c = mix(vec3(0.17, 0.23, 0.29), vec3(0.035, 0.055, 0.10), smoothstep(0.25, 1.0, uv.y));
  float cl = fbm(vec2(p.x * 1.6 + uTime * 0.02, uv.y * 4.0 - uTime * 0.008));
  c += vec3(0.10, 0.13, 0.16) * (cl - 0.45) * smoothstep(0.35, 0.8, uv.y) * 1.8;
  float n, at, flash = strike(n, at);
  if (flash > 0.004) {
    c += vec3(0.30, 0.36, 0.52) * flash * (0.25 + 1.3 * cl * cl) * exp(-abs(p.x - at) * 2.2) * smoothstep(0.2, 0.7, uv.y);
    c += bolts(uv, p, n, at, flash);
  }
  c = mix(c, vec3(0.075, 0.11, 0.145), below(hz + 0.02 + 0.11 * fbm(vec2(p.x * 3.0, 5.0)), uv.y));
  c = mix(c, vec3(0.03, 0.05, 0.07), below(hz + 0.055 * fbm(vec2(p.x * 9.0, 2.0)), uv.y));
  vec2 lamp = vec2(-0.11, hz + 0.022);
  c += vec3(1.0, 0.62, 0.28) * (exp(-length(p - lamp) * 34.0) * 0.55 + (1.0 - smoothstep(0.002, 0.006, length(p - lamp))) * 0.7);
  if (d > 0.0) {
    float wave = ns(vec2(p.x * 9.0, d * 90.0 / (1.0 + d * 8.0) - uTime * 0.7));
    c = mix(vec3(0.10, 0.145, 0.185), vec3(0.022, 0.036, 0.058), smoothstep(0.0, 0.3, d)) * (0.8 + 0.4 * wave);
    c += vec3(1.0, 0.58, 0.25) * exp(-abs(p.x - lamp.x + (wave - 0.5) * 0.05) * 55.0) * exp(-d * 9.0) * 0.42;
    c += vec3(0.34, 0.40, 0.58) * flash * exp(-abs(p.x - at + (wave - 0.5) * 0.12) * 13.0) * (0.35 + 0.65 * wave) * exp(-d * 3.0) * 0.6;
    vec2 g = vec2(p.x, 1.2) / (d + 0.08) * 1.25;
    vec2 id = floor(g); float r = h2(id + 3.0), life = fract(uTime * 0.55 + r);
    float turn = h2(id + floor(uTime * 0.55 + r) * 7.0);
    vec2 o = (vec2(turn, h1(turn * 53.0)) - 0.5) * 0.4;
    float ring = 1.0 - smoothstep(0.0, 0.045, abs(length(fract(g) - 0.5 - o) - life * 0.28));
    c += vec3(0.34, 0.44, 0.50) * ring * (1.0 - life) * smoothstep(0.01, 0.12, d) * 0.55;
  }
  return c + drops(uv, p);
}`,
  wind: `
vec3 scene(vec2 uv, vec2 p) {
  vec3 c = mix(vec3(0.60, 0.36, 0.27), vec3(0.24, 0.20, 0.32), smoothstep(0.2, 0.55, uv.y));
  c = mix(c, vec3(0.07, 0.10, 0.21), smoothstep(0.45, 1.0, uv.y));
  float n = fbm(vec2(p.x * 1.5 - uTime * 0.045, uv.y * 5.0) + 0.7 * fbm(vec2(p.x * 2.0 - uTime * 0.03, uv.y * 3.0)));
  c = mix(c, vec3(0.62, 0.40, 0.37) * (1.15 - uv.y * 0.75), smoothstep(0.42, 0.85, n) * 0.6 * smoothstep(0.22, 0.45, uv.y));
  c = mix(c, vec3(0.27, 0.19, 0.24), below(0.22 + 0.14 * fbm(vec2(p.x * 2.2, 8.0)), uv.y));
  c = mix(c, vec3(0.16, 0.125, 0.16), below(0.17 + 0.12 * fbm(vec2(p.x * 2.8, 4.0)), uv.y));
  for (int l = 0; l < 3; l++) {
    float k = float(l), base = 0.135 - k * 0.05;
    float gust = fbm(vec2(p.x * 2.0 - uTime * 0.7, k * 3.0));
    float lift = max(0.0, uv.y - base + 0.06);
    float x = (p.x - (0.35 + gust * 1.5 + 0.12 * sin(uTime * 1.7 + p.x * 14.0 + k)) * lift * lift * 4.5) * (95.0 - k * 24.0) + k * 31.0;
    float top = base + 0.03 + 0.085 * h1(floor(x) + k * 71.0);
    float w = 0.5 * clamp((top - uv.y) / 0.09, 0.0, 1.0);
    float blade = max(step(uv.y, base - 0.01), (1.0 - smoothstep(max(w - 0.1, 0.0), w + 0.02, abs(fract(x) - 0.5))) * step(uv.y, top));
    c = mix(c, mix(vec3(0.21, 0.165, 0.13), vec3(0.035, 0.036, 0.05), k * 0.5) * (0.75 + gust * 0.6), blade);
  }
  return leaves(c, p);
}`,
  fire: `
vec3 scene(vec2 uv, vec2 p) {
  float flick = 0.8 + 0.2 * ns(vec2(uTime * 2.2, 0.0));
  vec3 c = vec3(0.030, 0.016, 0.020) + vec3(0.42, 0.14, 0.035) * exp(-uv.y * 3.0) * flick;
  float n = fbm(vec2(p.x * 4.0, uv.y * 2.4 - uTime * 0.75));
  float n2 = fbm(vec2(p.x * 7.0 + n * 1.8, uv.y * 4.6 - uTime * 1.35));
  float v = n2 * 1.15 + n * 0.45 - uv.y * 3.3 - p.x * p.x * 1.3 - 0.12;
  float f = smoothstep(0.0, 0.75, v);
  c += vec3(0.95, 0.27, 0.045) * f * 0.9 + vec3(0.75, 0.42, 0.12) * f * f * f * 0.7;
  for (int l = 0; l < 3; l++) {
    float k = float(l);
    vec2 g = vec2(p.x * (8.0 + k * 3.0) + 0.45 * sin(uTime * 0.6 + uv.y * 7.0 + k * 2.0), uv.y * (6.0 + k * 2.0) - uTime * (0.55 + k * 0.2));
    float r = h2(floor(g) + k * 13.0);
    vec2 o = (vec2(h1(r * 71.0), h1(r * 29.0)) - 0.5) * 0.6;
    float e = length(fract(g) - 0.5 - o);
    float spark = (1.0 - smoothstep(0.0, 0.055, e)) + 0.25 * (1.0 - smoothstep(0.0, 0.2, e));
    c += vec3(1.0, 0.50, 0.16) * spark * step(0.72, r) * (1.0 - smoothstep(0.35, 1.0, uv.y)) * (0.6 + 0.4 * sin(uTime * 5.0 + r * 90.0));
  }
  return 1.0 - exp(-c * 1.15); // bright spots stay orange instead of turning yellow-green
}`,
  dawn: `
vec3 scene(vec2 uv, vec2 p) {
  vec3 c = mix(vec3(0.72, 0.43, 0.25), vec3(0.42, 0.29, 0.35), smoothstep(0.25, 0.55, uv.y));
  c = mix(c, vec3(0.10, 0.16, 0.30), smoothstep(0.45, 1.0, uv.y));
  float d = length(p - vec2(0.05, 0.325 + 0.012 * sin(uTime * 0.05)));
  c += vec3(0.95, 0.58, 0.26) * exp(-d * 5.5) * 0.55;
  vec2 up = p - vec2(0.05, 0.325);
  float turn = atan(up.x, up.y), rays = ns(vec2(turn * 7.0 + uTime * 0.05, 2.0)) * ns(vec2(turn * 15.0 - uTime * 0.08, 6.0));
  c += vec3(0.95, 0.62, 0.34) * smoothstep(0.02, 0.75, rays) * exp(-d * 3.0) * smoothstep(0.03, 0.14, d) * 0.5;
  c = mix(c, vec3(1.0, 0.84, 0.58), 1.0 - smoothstep(0.040, 0.047, d));
  float n = fbm(vec2(p.x * 1.6 + uTime * 0.012, uv.y * 8.0));
  c = mix(c, vec3(0.80, 0.50, 0.37) * (1.2 - uv.y * 0.8), smoothstep(0.48, 0.82, n) * 0.5 * smoothstep(0.36, 0.5, uv.y));
  for (int i = 0; i < 6; i++) {
    float k = float(i), r = h1(k + 4.0);
    vec2 at = vec2(fract(r + uTime * (0.012 + r * 0.006)) * 1.8 - 0.9, 0.70 + 0.16 * h1(k + 9.0) + 0.01 * sin(uTime * 0.5 + k));
    vec2 q = (p - at) * (62.0 + 26.0 * h1(k + 2.0));
    float x = abs(q.x), wing = x * (0.35 + 0.5 * sin(uTime * (4.5 + r * 2.0) + k * 2.0)) - x * x * 0.3;
    c = mix(c, vec3(0.07, 0.07, 0.12), (1.0 - smoothstep(0.05, 0.19, abs(q.y - wing))) * (1.0 - smoothstep(0.8, 1.05, x)));
  }
  for (int l = 0; l < 4; l++) {
    float k = float(l), top = 0.265 - k * 0.062 + 0.15 * fbm(vec2(p.x * (1.9 + k * 0.7) + k * 5.0, k));
    c = mix(c, mix(vec3(0.44, 0.29, 0.29), vec3(0.045, 0.055, 0.09), k / 3.0), below(top, uv.y));
    float mist = fbm(vec2(p.x * 2.2 - uTime * 0.03 * (k + 1.0), uv.y * 9.0 + k * 4.0));
    c += vec3(0.42, 0.26, 0.19) * mist * exp(-abs(uv.y - top + 0.055) * 26.0) * (0.5 - k * 0.13);
  }
  return c;
}`,
};

export const fragmentFor = (scene: Scene | 'photo' | 'story') => COMMON + STORM + (scene === 'photo' ? PHOTO : scene === 'story' ? STORY_SHADER : BODY[scene]) + MAIN;
