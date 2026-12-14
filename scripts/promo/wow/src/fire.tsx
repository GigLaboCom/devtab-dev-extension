import { useLayoutEffect, useRef } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import type { FC } from 'react';

// Procedural fire: a WebGL fragment shader (value noise, fbm with domain warping, rising over time), drawn once per
// frame from the frame number — the same film every render. One layer can draw:
//   - the ground (`ground`): the dark of the mark's tile with slow, warped smoke and heat haze, lit from the fire;
//   - a bed of flames along the bottom (`bed`, `bedH`);
//   - up to three burning boxes (`boxes`): flames rise from a box's top edge and lick around its sides, with a soft
//     glow around it — the UI card, the big words, the mark;
//   - a fire wipe (`wipe` 0 → 1): flames rise from the bottom until they fill the frame.
// The flame's colours go from a cyan-blue base (the mark's cyan, as in a gas flame) through deep red and orange to
// yellow-white tips. The canvas is drawn at half size and scaled up: fire is soft, the GPU does less.

/** A burning box in frame pixels: strength k, flames flameH frame heights tall; `sides` lets them climb its sides. */
export type Box = { x: number; y: number; w: number; h: number; k: number; flameH: number; sides?: boolean };
export type FireProps = { ground?: boolean; bed: number; bedH: number; boxes: Box[]; wipe?: number; warm?: number };

const VERT = `attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uGround;
uniform float uBed;
uniform float uBedH;
uniform float uWipe;
uniform vec4 uBox[3];
uniform vec2 uBoxP[3];

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p){
  float v = 0.0; float a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return v;
}

// Flames over [x0, x1] rising from yb (y up, in frame heights), up to about h high, of strength k.
float flames(vec2 p, float x0, float x1, float yb, float h, float k, float seed){
  if (k <= 0.0) return 0.0;
  float dy = p.y - yb;
  float mx = smoothstep(x0 - 0.05, x0 + 0.06, p.x) * smoothstep(x1 + 0.05, x1 - 0.06, p.x);
  vec2 q = vec2(p.x * 3.4 + seed, dy * 2.2 - uTime * 1.7);
  float w = fbm(q * 0.9 + vec2(0.0, -uTime * 0.6));
  float n = fbm(q + vec2(w * 1.4, w * 0.8));
  // Taller in the middle, lower towards the ends: tongues, not a block.
  float u = clamp((p.x - x0) / max(x1 - x0, 0.001), 0.0, 1.0);
  float hh = h * (0.35 + 1.1 * n) * (0.3 + 0.7 * sin(3.14159 * u));
  float v = 1.0 - dy / max(hh, 0.001);
  v -= (1.0 - n) * 0.45;
  v *= mx * k * smoothstep(-0.04, 0.03, dy);
  return clamp(v, 0.0, 1.0);
}

vec3 fireColour(float v, float dy){
  vec3 c = mix(vec3(0.0), vec3(0.50, 0.03, 0.0), smoothstep(0.0, 0.22, v));
  c = mix(c, vec3(1.0, 0.30, 0.02), smoothstep(0.18, 0.48, v));
  c = mix(c, vec3(1.0, 0.68, 0.16), smoothstep(0.42, 0.72, v));
  c = mix(c, vec3(1.0, 0.95, 0.80), smoothstep(0.72, 1.0, v));
  // The base burns blue-cyan, like gas: the mark's cyan.
  float base = exp(-max(dy, 0.0) * 22.0) * smoothstep(0.05, 0.4, v);
  c = mix(c, vec3(0.0, 0.80, 1.0) * (0.6 + v), base * 0.55);
  return c;
}

void main(){
  float aspect = uRes.x / uRes.y;
  vec2 p = vec2(gl_FragCoord.x / uRes.y, gl_FragCoord.y / uRes.y);
  float t = uTime;

  float v = 0.0; float dyMin = 1.0; float halo = 0.0;
  // The bed along the bottom.
  float fb = flames(p, -0.2, aspect + 0.2, -0.02, uBedH, uBed, 0.0);
  if (fb > v) { v = fb; dyMin = p.y; }
  for (int i = 0; i < 3; i++) {
    vec4 b = uBox[i]; vec2 bp = uBoxP[i];
    if (bp.x <= 0.0) continue;
    float x0 = b.x * aspect; float x1 = b.z * aspect; float top = 1.0 - b.y; float bottom = 1.0 - b.w;
    float h = abs(bp.y);
    float f = flames(p, x0, x1, top - 0.015, h, bp.x, float(i) * 7.3 + 3.1);
    // Tongues up the sides too (a positive flame height): the box burns along its height.
    if (bp.y > 0.0) {
      float side = flames(p, x0 - 0.01, x1 + 0.01, bottom, (top - bottom) + h * 0.6, bp.x * 0.55, float(i) * 3.7);
      f = max(f, side * (1.0 - smoothstep(x0 + 0.03, x0 + 0.12, p.x) * smoothstep(x1 - 0.03, x1 - 0.12, p.x)));
    }
    // Words and the mark (no side flames): the fire starts softly just above them, with no bright base line.
    if (bp.y < 0.0) f *= smoothstep(top - 0.02, top + 0.05, p.y);
    if (f > v) { v = f; dyMin = bp.y > 0.0 ? p.y - top : 1.0; }
    vec2 d = max(vec2(x0 - p.x, bottom - p.y), vec2(p.x - x1, p.y - top));
    float dist = length(max(d, 0.0));
    if (bp.y > 0.0) {
      halo += bp.x * exp(-dist * 14.0) * 0.55;
    } else {
      // Words and the mark: a soft round glow, not a lit box.
      vec2 c = vec2((x0 + x1) * 0.5, (top + bottom) * 0.5);
      vec2 r = vec2((x1 - x0) * 0.6, max((top - bottom) * 1.2, h * 0.5));
      float e = length((p - c) / r);
      halo += bp.x * exp(-e * e * 1.6) * 0.32;
    }
  }
  // The wipe: flames climb past the top, then the frame is fire.
  if (uWipe > 0.0) {
    float fw = flames(p, -0.3, aspect + 0.3, -0.1, uWipe * 2.2, 1.0, 11.0);
    float n = fbm(vec2(p.x * 2.5, p.y * 2.0 - t * 2.4));
    fw = max(fw, smoothstep(0.62, 1.0, uWipe) * (0.25 + 0.75 * n * n * 1.4));
    if (fw > v) { v = fw; dyMin = p.y; }
  }

  vec3 fire = fireColour(v, dyMin);
  vec3 glow = vec3(1.0, 0.42, 0.08) * halo;

  if (uGround > 0.5) {
    // Smoke and heat haze: warped noise drifting up, lit warm from below and cool from above.
    vec2 s = vec2(p.x * 1.3, p.y * 1.6 - t * 0.12);
    float warp = fbm(s * 1.2 + t * 0.05);
    float smoke = fbm(s + warp * 1.6);
    vec3 ground = vec3(0.024, 0.031, 0.047);
    ground += vec3(0.0, 0.16, 0.20) * smoke * smoke * smoothstep(0.2, 1.0, p.y) * 0.6;
    ground += vec3(0.55, 0.14, 0.02) * smoke * exp(-p.y * 2.6) * (0.25 + uBed * 0.9);
    vec3 col = ground + glow + fire * (0.25 + 0.75 * v) * 1.25;
    gl_FragColor = vec4(min(col, vec3(1.0)), 1.0);
  } else {
    vec3 col = fire * (0.25 + 0.75 * v) * 1.25 + glow;
    float a = clamp(max(col.r, max(col.g, col.b)) * 1.15, 0.0, 1.0);
    gl_FragColor = vec4(min(col, vec3(a)), a);
  }
}`;

type GL = {
  gl: WebGLRenderingContext;
  u: Record<string, WebGLUniformLocation | null>;
};

const setup = (canvas: HTMLCanvasElement): GL => {
  const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: true, antialias: false });
  if (!gl) throw new Error('no WebGL: render with chromiumOptions.gl = angle');
  const shader = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? 'link');
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(a);
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const u: GL['u'] = {};
  for (const name of ['uRes', 'uTime', 'uGround', 'uBed', 'uBedH', 'uWipe', 'uBox', 'uBoxP'])
    u[name] = gl.getUniformLocation(prog, name);
  return { gl, u };
};

export const Fire: FC<FireProps & { z?: number }> = ({ ground = false, bed, bedH, boxes, wipe = 0, z }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const ref = useRef<HTMLCanvasElement>(null);
  const gl = useRef<GL | null>(null);
  const W = Math.round(width / 2);
  const H = Math.round(height / 2);
  useLayoutEffect(() => {
    const canvas = ref.current!;
    gl.current = setup(canvas);
    return () => {
      gl.current?.gl.getExtension('WEBGL_lose_context')?.loseContext();
      gl.current = null;
    };
  }, []);
  useLayoutEffect(() => {
    const g = gl.current;
    if (!g) return;
    const { gl: c, u } = g;
    c.viewport(0, 0, W, H);
    c.clearColor(0, 0, 0, 0);
    c.clear(c.COLOR_BUFFER_BIT);
    c.uniform2f(u.uRes, W, H);
    c.uniform1f(u.uTime, frame / fps);
    c.uniform1f(u.uGround, ground ? 1 : 0);
    c.uniform1f(u.uBed, bed);
    c.uniform1f(u.uBedH, bedH);
    c.uniform1f(u.uWipe, wipe);
    const rects = new Float32Array(12);
    const params = new Float32Array(6);
    boxes.slice(0, 3).forEach((b, i) => {
      rects.set([b.x / width, b.y / height, (b.x + b.w) / width, (b.y + b.h) / height], i * 4);
      params.set([b.k, b.sides === false ? -b.flameH : b.flameH], i * 2);
    });
    c.uniform4fv(u.uBox, rects);
    c.uniform2fv(u.uBoxP, params);
    c.drawArrays(c.TRIANGLE_STRIP, 0, 4);
  });
  return (
    <canvas
      ref={ref}
      width={W}
      height={H}
      style={{ position: 'absolute', left: 0, top: 0, width, height, zIndex: z, pointerEvents: 'none' }}
    />
  );
};
