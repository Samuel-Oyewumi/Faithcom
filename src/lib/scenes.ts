// Moving scenes for the Watch view. They are drawn by the graphics card as they play, so there
// are no video files to download and they never visibly loop.

export type Scene = 'night' | 'rain' | 'wind' | 'fire' | 'dawn';

const EVERY: Scene[] = ['night', 'dawn', 'wind', 'rain', 'fire'];
const VERSES_EACH = 2; // long enough to settle into a picture, short enough that it does not stand still

export interface Picture {
  scene: Scene;
  /** Which of the many landscapes this scene can draw. */
  view: number;
}

/**
 * The picture for a verse. A background sound keeps its own scene and only the landscape changes;
 * without one, the scenes follow each other.
 */
export function pictureFor(ambience: string, chapter: number, verseIndex: number): Picture {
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
  float turn = floor(uTime / 8.0), secs = mod(uTime, 8.0); // a shooting star every eight seconds
  vec2 dir = vec2(-0.942, -0.335), rel = p - vec2(h1(turn) * 0.5 - 0.05, 0.70 + 0.2 * h1(turn + 5.0)) - dir * secs * 0.5;
  float tail = -dot(rel, dir), off = abs(dot(rel, vec2(-dir.y, dir.x)));
  c += vec3(0.95, 0.95, 1.0) * smoothstep(0.0, 0.008, tail) * (1.0 - smoothstep(0.0, 0.15, tail)) * (1.0 - smoothstep(0.0, 0.003, off)) * (1.0 - smoothstep(0.5, 1.1, secs));
  float d = length(p - vec2(0.12, 0.82));
  c += vec3(0.55, 0.55, 0.70) * exp(-d * 9.0) * 0.45;
  c = mix(c, vec3(0.93, 0.91, 0.84) * (0.86 + 0.14 * ns(p * 60.0)), 1.0 - smoothstep(0.030, 0.034, d));
  c = mix(c, vec3(0.055, 0.06, 0.14), below(0.17 + 0.16 * fbm(vec2(p.x * 2.4, 3.0)), uv.y));
  c += vec3(0.10, 0.11, 0.20) * exp(-abs(uv.y - 0.19) * 22.0) * fbm(vec2(p.x * 2.0 - uTime * 0.09, uv.y * 7.0)) * 1.5;
  return mix(c, vec3(0.015, 0.018, 0.05), below(0.06 + 0.15 * fbm(vec2(p.x * 3.2 + 7.0, 1.0)), uv.y));
}`,
  rain: `
vec3 scene(vec2 uv, vec2 p) {
  float hz = 0.30, d = hz - uv.y;
  vec3 c = mix(vec3(0.17, 0.23, 0.29), vec3(0.035, 0.055, 0.10), smoothstep(0.25, 1.0, uv.y));
  float cl = fbm(vec2(p.x * 1.6 + uTime * 0.02, uv.y * 4.0 - uTime * 0.008));
  c += vec3(0.10, 0.13, 0.16) * (cl - 0.45) * smoothstep(0.35, 0.8, uv.y) * 1.8;
  c = mix(c, vec3(0.075, 0.11, 0.145), below(hz + 0.02 + 0.11 * fbm(vec2(p.x * 3.0, 5.0)), uv.y));
  c = mix(c, vec3(0.03, 0.05, 0.07), below(hz + 0.055 * fbm(vec2(p.x * 9.0, 2.0)), uv.y));
  vec2 lamp = vec2(-0.11, hz + 0.022);
  c += vec3(1.0, 0.62, 0.28) * (exp(-length(p - lamp) * 34.0) * 0.55 + (1.0 - smoothstep(0.002, 0.006, length(p - lamp))) * 0.7);
  if (d > 0.0) {
    float wave = ns(vec2(p.x * 9.0, d * 90.0 / (1.0 + d * 8.0) - uTime * 0.7));
    c = mix(vec3(0.10, 0.145, 0.185), vec3(0.022, 0.036, 0.058), smoothstep(0.0, 0.3, d)) * (0.8 + 0.4 * wave);
    c += vec3(1.0, 0.58, 0.25) * exp(-abs(p.x - lamp.x + (wave - 0.5) * 0.05) * 55.0) * exp(-d * 9.0) * 0.42;
    vec2 g = vec2(p.x, 1.2) / (d + 0.08) * 1.25;
    vec2 id = floor(g); float r = h2(id + 3.0), life = fract(uTime * 0.55 + r);
    float turn = h2(id + floor(uTime * 0.55 + r) * 7.0);
    vec2 o = (vec2(turn, h1(turn * 53.0)) - 0.5) * 0.4;
    float ring = 1.0 - smoothstep(0.0, 0.045, abs(length(fract(g) - 0.5 - o) - life * 0.28));
    c += vec3(0.34, 0.44, 0.50) * ring * (1.0 - life) * smoothstep(0.01, 0.12, d) * 0.55;
  }
  for (int l = 0; l < 3; l++) {
    float k = float(l), s = 1.0 + k * 0.7;
    vec2 q = vec2((p.x + uv.y * 0.05) * 34.0 * s, uv.y * 1.3 * s);
    float r = h1(floor(q.x) + k * 57.0), y = fract(q.y + uTime * (1.5 + r * 0.7) + r * 10.0);
    float drop = smoothstep(0.0, 0.01, y) * (1.0 - smoothstep(0.01, 0.17, y)) * (1.0 - smoothstep(0.02, 0.11, abs(fract(q.x) - 0.5)));
    c += vec3(0.60, 0.72, 0.82) * drop * step(0.4, r) * 0.24 / s;
  }
  return c;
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
  return c;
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

export const fragmentFor = (scene: Scene) => COMMON + BODY[scene] + MAIN;
