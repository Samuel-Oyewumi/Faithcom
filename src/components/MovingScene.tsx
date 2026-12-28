import { useEffect, useRef } from 'react';
import { partNumbers } from '../lib/motion';
import { fragmentFor, Picture, Scene, VERTEX } from '../lib/scenes';

const FRAME_MS = 1000 / 30;
const MAX_PIXELS = 420_000; // soft scenes look the same drawn small, and phones stay cool
const PHOTO_PIXELS = 1_000_000; // a photograph has to stay sharp
const MIN_PIXELS = 50_000;
const SLOW_MS = 60; // slower than this on average: draw fewer pixels
const FADE_S = 1.2;

const failed = new Set<string>(); // photographs that could not be loaded: their drawn scene is used

const photoOf = (p: Picture) => (p.photo && !failed.has(p.photo.url) ? p.photo : undefined);
const kindOf = (p: Picture) => (photoOf(p) ? (photoOf(p)!.motion ? 'story' : 'photo') : p.scene);
const keyOf = (p: Picture) => photoOf(p)?.url ?? `${p.scene} ${p.view}`;

function build(gl: WebGLRenderingContext, scene: Scene | 'photo' | 'story') {
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragmentFor(scene)]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(scene, gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  const at = gl.getAttribLocation(program, 'a');
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  return { program, size: uniform('uSize'), time: uniform('uTime'), fade: uniform('uFade'), view: uniform('uView'), shape: uniform('uShape'), water: uniform('uWater'), mist: uniform('uMist'), sky: uniform('uSky'), skyLight: uniform('uSkyLight'), flame: uniform('uFlame'), night: uniform('uNight'), rain: uniform('uRain'), wind: uniform('uWind') };
}

/** Fills its parent with a moving scene. Without WebGL the parent's own background shows. */
export function MovingScene({ picture }: { picture: Picture }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wanted = useRef(picture);
  wanted.current = picture;

  useEffect(() => {
    const canvas = canvasRef.current!;
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false });
    if (!gl) {
      canvas.style.display = 'none';
      return;
    }
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    let shown = wanted.current;
    let drawn: ReturnType<typeof build> | null = null;
    let texture: WebGLTexture | null = null;
    let fade = 0;
    let last = performance.now();
    let frame = 0;
    let slower = 1; // how much smaller it is drawn on a slow phone
    let loading = '';
    let ready: { url: string; image: HTMLImageElement } | null = null;
    let average = FRAME_MS;

    const isShown = () => keyOf(shown) === keyOf(wanted.current);

    // The next photograph is fetched while the present picture is still up
    const isReady = (url: string) => {
      if (ready?.url === url) return true;
      if (loading !== url) {
        loading = url;
        const image = new Image();
        image.onload = () => { if (loading === url) ready = { url, image }; };
        image.onerror = () => { failed.add(url); loading = ''; };
        image.src = url;
      }
      return false;
    };

    const show = (next: Picture) => {
      if (drawn) gl.deleteProgram(drawn.program);
      drawn = build(gl, kindOf(next));
      const photo = photoOf(next);
      if (photo && ready) {
        if (!texture) texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, ready.image);
        for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.uniform1f(drawn.shape, photo.shape);
        gl.uniform2f(drawn.water, photo.water?.[0] ?? 0, photo.water?.[1] ?? 0);
        gl.uniform1f(drawn.mist, photo.mist ?? 0);
        gl.uniform1f(drawn.sky, photo.sky);
        gl.uniform1f(drawn.skyLight, photo.skyLight ?? 0.56);
        gl.uniform2f(drawn.flame, photo.flame?.[0] ?? 0, photo.flame?.[1] ?? 0);
        gl.uniform1f(drawn.night, photo.night ? 1 : 0);
        const { motion } = photo;
        if (motion) {
          const set = (name: string) => gl.getUniformLocation(drawn!.program, name);
          const { where, how } = partNumbers(motion);
          const rise = new Float32Array(8);
          motion.rise?.slice(0, 2).forEach((spot, i) => rise.set(spot, i * 4));
          gl.uniform4fv(set('uWhere'), where);
          gl.uniform4fv(set('uHow'), how);
          gl.uniform4fv(set('uRise'), rise);
          gl.uniform2f(drawn.water, motion.water?.[0] ?? 0, motion.water?.[1] ?? 0);
          gl.uniform2f(drawn.flame, motion.flame?.[0] ?? 0, motion.flame?.[1] ?? 0);
          gl.uniform1f(set('uClouds'), motion.clouds ?? 0);
          gl.uniform1f(set('uStars'), motion.stars ?? 0);
          gl.uniform1f(set('uDrops'), motion.rain ? 1 : 0);
          gl.uniform1f(set('uSpecks'), motion.specks ? 1 : 0);
        }
      }
      shown = next;
    };

    const setUp = () => {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      drawn = null;
      texture = null;
      fade = 0;
    };

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (now - last < FRAME_MS - 2 || gl.isContextLost()) return;
      const took = Math.min(500, now - last);
      const step = Math.min(100, took) / 1000 / FADE_S;
      average += (took - average) * 0.15;
      if (average > SLOW_MS && slower < 16) {
        slower *= 2;
        average = FRAME_MS;
      }
      last = now;
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return;
      if (!drawn) {
        const first = photoOf(wanted.current);
        if (first && !isReady(first.url)) return;
        show(wanted.current);
      }
      const isPhoto = photoOf(shown) !== undefined;
      const pixels = Math.max(MIN_PIXELS, (isPhoto ? PHOTO_PIXELS : MAX_PIXELS) / slower);
      const scale = Math.min(isPhoto ? devicePixelRatio : 1, Math.sqrt(pixels / (w * h)));
      const width = Math.round(w * scale);
      const height = Math.round(h * scale);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
      // Another picture is due: fade this one out, then the new one in
      const nextPhoto = photoOf(wanted.current);
      const waiting = !isShown() && nextPhoto !== undefined && !isReady(nextPhoto.url);
      fade = Math.max(0, Math.min(1, fade + (isShown() || waiting ? step : -step)));
      if (fade === 0 && !isShown()) show(wanted.current);
      if (!drawn) return;
      gl.uniform2f(drawn.size, width, height);
      gl.uniform1f(drawn.time, still.matches ? 20 : (now / 1000) % 3600);
      gl.uniform1f(drawn.fade, fade);
      gl.uniform1f(drawn.view, isPhoto ? 0 : shown.view % 60);
      const { weather } = photoOf(shown)?.indoors ? shown : wanted.current; // the sound may change while a picture is up
      gl.uniform1f(drawn.rain, weather === 'rain' ? 1 : 0);
      gl.uniform1f(drawn.wind, weather === 'wind' ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const lost = (e: Event) => e.preventDefault(); // allows it to come back
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', setUp);
    setUp();
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', setUp);
      if (drawn) gl.deleteProgram(drawn.program);
      gl.deleteTexture(texture);
    };
  }, []);

  return <canvas ref={canvasRef} data-scene={picture.scene} data-photo={picture.photo?.url} data-view={picture.view} aria-hidden="true" className="absolute inset-0 w-full h-full" />;
}
