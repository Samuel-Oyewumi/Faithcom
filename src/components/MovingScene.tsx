import { useEffect, useRef } from 'react';
import { fragmentFor, Picture, Scene, VERTEX } from '../lib/scenes';

const FRAME_MS = 1000 / 30;
const MAX_PIXELS = 420_000; // soft scenes look the same drawn small, and phones stay cool
const MIN_PIXELS = 50_000;
const SLOW_MS = 60; // slower than this on average: draw fewer pixels
const FADE_S = 1.2;

function build(gl: WebGLRenderingContext, scene: Scene) {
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
  return { program, size: uniform('uSize'), time: uniform('uTime'), fade: uniform('uFade'), view: uniform('uView') };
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
    let drawn: ReturnType<typeof build>;
    let fade = 0;
    let last = performance.now();
    let frame = 0;
    let pixels = MAX_PIXELS;
    let average = FRAME_MS;

    const isShown = () => shown.scene === wanted.current.scene && shown.view === wanted.current.view;

    const setUp = () => {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      drawn = build(gl, shown.scene);
    };

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (now - last < FRAME_MS - 2 || gl.isContextLost()) return;
      const took = Math.min(500, now - last);
      const step = Math.min(100, took) / 1000 / FADE_S;
      average += (took - average) * 0.15;
      if (average > SLOW_MS && pixels > MIN_PIXELS) {
        pixels = Math.max(MIN_PIXELS, pixels / 2);
        average = FRAME_MS;
      }
      last = now;
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return;
      const scale = Math.min(1, Math.sqrt(pixels / (w * h)));
      const width = Math.round(w * scale);
      const height = Math.round(h * scale);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
      // Another picture is due: fade this one out, then the new one in
      fade = Math.max(0, Math.min(1, fade + (isShown() ? step : -step)));
      if (fade === 0 && !isShown()) {
        if (shown.scene !== wanted.current.scene) {
          gl.deleteProgram(drawn.program);
          drawn = build(gl, wanted.current.scene);
        }
        shown = wanted.current;
      }
      gl.uniform2f(drawn.size, width, height);
      gl.uniform1f(drawn.time, still.matches ? 20 : (now / 1000) % 3600);
      gl.uniform1f(drawn.fade, fade);
      gl.uniform1f(drawn.view, shown.view % 60);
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
      gl.deleteProgram(drawn.program);
    };
  }, []);

  return <canvas ref={canvasRef} data-scene={picture.scene} data-view={picture.view} aria-hidden="true" className="absolute inset-0 w-full h-full" />;
}
