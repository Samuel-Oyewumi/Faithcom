// How each storybook picture moves in Watch. Nothing here is video: the graphics card bends the drawing a
// little as it plays. Places run from 0 to 1, from the left and from the foot of the picture.

/** Middle across, middle up, half the width, half the height. */
type Spot = [x: number, y: number, w: number, h: number];
type Kind = keyof typeof KINDS;

export interface Motion {
  /** Clouds drift above this height. */
  clouds?: number;
  /** Stars twinkle above this height. */
  stars?: number;
  /** Foot and top of the water. Only its blue parts move, not the land. */
  water?: [number, number];
  /** A flame or lamp, and its glow. */
  flame?: [number, number];
  /** Smoke or fire that keeps rising. */
  rise?: Spot[];
  /** Falling rain, with soft lightning. */
  rain?: boolean;
  /** Golden specks in the air. */
  specks?: boolean;
  parts?: [Kind, ...Spot][];
}

// Turn, lift, sway, speed. A lift below zero stretches from the feet, like breathing.
const KINDS = {
  person: [0, -0.007, 0.007, 1.3],
  walk: [0.02, 0.006, 0.004, 3.4],
  tree: [0, 0, 0.013, 0.8],
  fly: [0.05, 0.012, 0.006, 1.7],
  leap: [0.05, 0.018, 0, 1.1],
  ship: [0.035, 0.009, 0, 0.9],
  calm: [0.014, 0.005, 0, 0.7],
  hang: [0.09, 0, 0, 1.4],
} as const;

export const MAX_PARTS = 6;

const MOTION: Record<string, Motion> = {
  'g01-light': { clouds: 0.8, water: [0, 0.44], flame: [0.5, 0.29], specks: true },
  'g02-creatures': { water: [0.05, 0.28], stars: 0.76, parts: [['leap', 0.21, 0.265, 0.13, 0.08], ['fly', 0.25, 0.755, 0.2, 0.07], ['fly', 0.79, 0.76, 0.18, 0.06], ['person', 0.6, 0.205, 0.13, 0.05], ['person', 0.8, 0.25, 0.12, 0.06], ['person', 0.79, 0.1, 0.13, 0.07]] },
  'g03-eden': { clouds: 0.8, water: [0.1, 0.23], specks: true, parts: [['tree', 0.23, 0.42, 0.28, 0.12], ['tree', 0.83, 0.39, 0.25, 0.1], ['person', 0.4, 0.1, 0.09, 0.07], ['person', 0.22, 0.12, 0.09, 0.05], ['tree', 0.35, 0.27, 0.1, 0.05], ['tree', 0.67, 0.25, 0.09, 0.05]] },
  'g04-serpent': { clouds: 0.78, specks: true, flame: [0.71, 0.275], parts: [['fly', 0.49, 0.29, 0.13, 0.06], ['hang', 0.71, 0.28, 0.1, 0.07], ['walk', 0.25, 0.08, 0.13, 0.08], ['tree', 0.22, 0.34, 0.17, 0.08], ['tree', 0.85, 0.35, 0.16, 0.08], ['tree', 0.79, 0.08, 0.14, 0.07]] },
  'g05-leaving-eden': { clouds: 0.8, specks: true, flame: [0.503, 0.29], rise: [[0.503, 0.34, 0.07, 0.11]], parts: [['walk', 0.36, 0.13, 0.12, 0.1], ['tree', 0.11, 0.41, 0.15, 0.08], ['tree', 0.9, 0.4, 0.14, 0.08], ['tree', 0.28, 0.4, 0.07, 0.05], ['tree', 0.75, 0.39, 0.07, 0.05]] },
  'g06-cain-and-abel': { clouds: 0.8, specks: true, flame: [0.68, 0.22], rise: [[0.27, 0.34, 0.14, 0.11], [0.68, 0.43, 0.09, 0.22]], parts: [['person', 0.18, 0.22, 0.11, 0.13], ['person', 0.82, 0.21, 0.1, 0.14], ['tree', 0.07, 0.03, 0.1, 0.06]] },
  'g07-building-the-ark': { clouds: 0.76, specks: true, parts: [['walk', 0.39, 0.225, 0.08, 0.07], ['person', 0.61, 0.22, 0.09, 0.08], ['walk', 0.72, 0.31, 0.05, 0.06], ['walk', 0.25, 0.25, 0.08, 0.06], ['person', 0.93, 0.27, 0.06, 0.04]] },
  'g08-animals-two-by-two': { clouds: 0.72, flame: [0.475, 0.345], parts: [['walk', 0.19, 0.25, 0.13, 0.09], ['walk', 0.31, 0.225, 0.08, 0.05], ['walk', 0.42, 0.275, 0.08, 0.04], ['fly', 0.38, 0.342, 0.07, 0.025], ['person', 0.585, 0.315, 0.05, 0.05], ['walk', 0.51, 0.3, 0.04, 0.035]] },
  'g09-flood': { clouds: 0.68, water: [0, 0.21], rain: true, flame: [0.535, 0.255], parts: [['ship', 0.51, 0.28, 0.52, 0.2]] },
  'g10-dove': { clouds: 0.76, water: [0, 0.29], specks: true, parts: [['calm', 0.49, 0.35, 0.5, 0.17], ['fly', 0.69, 0.388, 0.07, 0.04], ['person', 0.58, 0.34, 0.07, 0.05]] },
  'g11-rainbow': { specks: true, flame: [0.565, 0.215], rise: [[0.565, 0.31, 0.05, 0.11]], parts: [['person', 0.44, 0.21, 0.08, 0.08], ['person', 0.67, 0.225, 0.08, 0.09], ['person', 0.79, 0.21, 0.08, 0.08], ['walk', 0.17, 0.215, 0.14, 0.04], ['walk', 0.31, 0.29, 0.07, 0.045], ['fly', 0.2, 0.44, 0.13, 0.03]] },
  'g12-babel': { specks: true, parts: [['person', 0.45, 0.2, 0.08, 0.05], ['person', 0.58, 0.235, 0.06, 0.05], ['walk', 0.54, 0.315, 0.1, 0.045], ['walk', 0.51, 0.392, 0.12, 0.04], ['hang', 0.655, 0.47, 0.03, 0.03], ['hang', 0.13, 0.35, 0.03, 0.03]] },
  'g13-abram-goes': { clouds: 0.77, specks: true, parts: [['walk', 0.69, 0.325, 0.16, 0.12], ['walk', 0.43, 0.34, 0.14, 0.09], ['walk', 0.24, 0.345, 0.09, 0.07], ['walk', 0.25, 0.285, 0.13, 0.045], ['walk', 0.08, 0.32, 0.1, 0.05]] },
  'g14-count-the-stars': { stars: 0.62, flame: [0.425, 0.257], parts: [['person', 0.745, 0.33, 0.09, 0.12], ['tree', 0.5, 0.33, 0.09, 0.07], ['tree', 0.17, 0.33, 0.1, 0.06]] },
  'g15-three-visitors': { clouds: 0.77, specks: true, parts: [['tree', 0.76, 0.49, 0.28, 0.09], ['person', 0.19, 0.305, 0.08, 0.1], ['person', 0.3, 0.305, 0.06, 0.1], ['person', 0.385, 0.305, 0.07, 0.09], ['person', 0.54, 0.305, 0.08, 0.1], ['person', 0.71, 0.3, 0.05, 0.05]] },
  'g16-isaac-born': { stars: 0.83, specks: true, flame: [0.885, 0.284], parts: [['person', 0.36, 0.3, 0.15, 0.14], ['person', 0.63, 0.32, 0.15, 0.14], ['tree', 0.05, 0.75, 0.09, 0.09], ['tree', 0.95, 0.75, 0.09, 0.09], ['tree', 0.94, 0.4, 0.09, 0.09]] },
  'g17-the-ram': { clouds: 0.77, specks: true, parts: [['person', 0.54, 0.29, 0.2, 0.14], ['person', 0.18, 0.31, 0.14, 0.09], ['tree', 0.76, 0.1, 0.08, 0.04], ['tree', 0.2, 0.1, 0.08, 0.04]] },
};

/** A picture without its own movement still has the slow camera and specks. */
export const motionFor = (name: string): Motion => MOTION[name] ?? { specks: true };

/** The numbers the graphics card needs for the moving parts, four for each. */
export function partNumbers(motion: Motion): { where: Float32Array; how: Float32Array } {
  const where = new Float32Array(MAX_PARTS * 4);
  const how = new Float32Array(MAX_PARTS * 4);
  motion.parts?.slice(0, MAX_PARTS).forEach(([kind, ...spot], i) => {
    where.set(spot, i * 4);
    how.set(KINDS[kind], i * 4);
  });
  return { where, how };
}

export const STORY_SHADER = `
uniform sampler2D uPhoto; uniform float uShape; uniform vec2 uWater; uniform vec2 uFlame; uniform float uClouds; uniform float uStars; uniform float uDrops; uniform float uSpecks;
uniform vec4 uRise[2]; uniform vec4 uWhere[${MAX_PARTS}]; uniform vec4 uHow[${MAX_PARTS}];
float spot(vec2 q, vec4 at) { return step(0.001, at.z) * (1.0 - smoothstep(0.65, 1.3, length((q - at.xy) / max(at.zw, vec2(0.001))))); }
vec3 scene(vec2 uv, vec2 p) {
  vec2 q = uv - 0.5; float s = uSize.x / uSize.y, t = uTime;
  if (s < uShape) q.x *= s / uShape; else q.y *= uShape / s;
  q = q * (0.93 - 0.08 * (0.5 - 0.5 * cos(t * 0.13))) + 0.5 + vec2(0.018 * sin(t * 0.11), 0.0);
  q.x += 0.012 * sin(t * 0.17) * (1.0 - smoothstep(0.05, 0.5, q.y)); // what is near slides past what is far
  vec2 at = q;
  for (int i = 0; i < ${MAX_PARTS}; i++) {
    vec4 w = uWhere[i], h = uHow[i];
    float m = spot(q, w);
    if (m > 0.0) {
      float k = float(i) * 2.3, a = h.x * sin(t * h.w + k), up = clamp((q.y - w.y + w.w) / (2.0 * w.w), 0.0, 1.0);
      vec2 r = q - w.xy;
      vec2 d = vec2(-r.y * a / uShape + h.z * up * (sin(t * h.w * 0.8 + k) + 0.4 * sin(t * h.w * 1.9 + k)), r.x * uShape * a);
      d.y += h.y < 0.0 ? -h.y * up * sin(t * h.w + k) : h.y * sin(t * h.w * 1.3 + k);
      at -= d * m;
    }
  }
  float flicker = 0.0;
  if (uFlame.y > 0.0) {
    float near = length((q - uFlame) * vec2(uShape, 1.0));
    at.x += (ns(vec2(t * 3.0, q.y * 18.0)) - 0.5) * 0.014 * smoothstep(0.0, 0.03, q.y - uFlame.y) * exp(-near * 30.0);
    flicker = (0.6 * ns(vec2(t * 2.0, 1.0)) + 0.4 * ns(vec2(t * 4.5, 5.0)) - 0.5) * exp(-near * 5.0);
  }
  vec3 plain = texture2D(uPhoto, at).rgb;
  float d = max(0.0, uWater.y - q.y);
  float wet = step(0.001, uWater.y) * smoothstep(uWater.x - 0.01, uWater.x + 0.04, q.y) * (1.0 - smoothstep(uWater.y - 0.025, uWater.y - 0.005, q.y)) * smoothstep(-0.02, 0.07, plain.b - plain.r);
  float wave = ns(vec2(q.x * 8.0, d * 60.0 / (1.0 + d * 5.0) - t * 0.7)) + 0.6 * ns(vec2(q.x * 19.0 + t * 0.3, d * 130.0 / (1.0 + d * 6.0) - t * 1.1)) - 0.8;
  at += vec2(0.5, 1.0) * wave * wet * (0.005 + 0.03 * d);
  // Two copies slide along and take turns to fade, so clouds and smoke flow without ever jumping back
  float rising = max(spot(q, uRise[0]), spot(q, uRise[1]));
  float cloud = step(0.001, uClouds) * smoothstep(uClouds, uClouds + 0.08, q.y);
  vec2 v = rising > 0.0 ? vec2(0.02 * (ns(vec2(q.y * 14.0 - t * 1.2, 3.0)) - 0.5), 0.05) * rising : vec2(0.05, 0.0) * cloud;
  float turn = t / (rising > 0.0 ? 2.6 : 11.0), one = fract(turn), two = fract(turn + 0.5);
  vec3 c = mix(texture2D(uPhoto, at - v * (one - 0.5)).rgb, texture2D(uPhoto, at - v * (two - 0.5)).rgb, abs(2.0 * one - 1.0));
  float lum = dot(c, vec3(0.3, 0.6, 0.1)), high = smoothstep(0.55, 0.9, q.y);
  c *= 1.0 + 0.30 * wave * wet + 0.6 * flicker;
  c *= 1.0 + 0.45 * (ns(vec2((q.x - 0.5) / (1.3 - q.y) * 7.0, t * 0.35)) - 0.5) * high * smoothstep(0.2, 0.6, lum); // light through the clouds
  if (uStars > 0.0) {
    c *= 1.0 + smoothstep(0.3, 0.6, lum) * smoothstep(uStars, uStars + 0.05, q.y) * 0.45 * (ns(q * vec2(22.0, 40.0) + vec2(t * 0.9, -t * 0.7)) - 0.5);
  }
  if (uDrops > 0.5) {
    float n, x, flash = strike(n, x);
    c = c * (1.0 + 0.6 * flash * (0.3 + 0.7 * high)) + vec3(0.10, 0.12, 0.18) * flash * high;
    c += drops(uv, p) * 1.3;
  }
  if (uSpecks > 0.5) for (int i = 0; i < 12; i++) {
    float k = float(i), r = h1(k + 5.0), go = fract(t * (0.02 + 0.02 * r) + h1(k + 9.0));
    float e = length(p - vec2((h1(k + 15.0) - 0.5) * 0.56 + 0.03 * sin(t * 0.5 + k * 2.0), 0.05 + 0.6 * go));
    c += vec3(1.0, 0.82, 0.45) * (0.7 * (1.0 - smoothstep(0.0010, 0.0034, e)) + 0.25 * exp(-e * 130.0)) * sin(3.14159 * go) * (0.6 + 0.4 * sin(t * 1.5 + k));
  }
  return c;
}`;
