// A module of ./composition.html.
// Procedural fire for the fire film: one WebGL fragment shader (value noise, fbm with domain warping, rising over
// time), drawn from t alone — every render the same. Ported from the wow film's shader (branch `wow-film`,
// scripts/promo/wow/src/fire.tsx) to plain WebGL, with two new parts: a burn front (a page burning away like paper: a
// ragged char edge with a glowing rim, flames licking up into the old picture) and ember rims (a rectangle smouldering
// at its edges, for the diff's changed lines).
// One canvas can draw, in canvas px (y down):
//   - the ground: dark smoke and heat haze, lit warm from the flames below (the backdrop only);
//   - a bed of flames along the bottom;
//   - up to 6 boxes: kind 0 a window burning behind (halo, flames up from its top and its sides), kind 1 words or the
//     mark (a soft round glow, flames rising softly above), kind 2 ember rims (smouldering edges, a faint warm fill,
//     small tongues when k > 0.6);
//   - one burn front across a rectangle.
// Sizes are in units (uUnit canvas px): the same fire at any canvas size.
// Colours: from a cyan base (the mark's cyan, like gas) through deep red and orange to yellow-white tips.

const VERT = `attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uUnit;
uniform float uTime;
uniform float uGround;
uniform float uBed;
uniform float uBedH;
uniform vec4 uBox[6];
uniform vec4 uBoxP[6];
uniform vec4 uBurn;
uniform vec2 uBurnP;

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

// Flames over [x0, x1] rising from yb (y up, units), about h high, strength k. Noise scrolls up fast (the gas
// rising), the columns sway more the higher they are, ridged noise carves the tongues; the height of the tongues
// changes slowly along the line.
float flames(vec2 p, float x0, float x1, float yb, float h, float k, float seed){
  if (k <= 0.0) return 0.0;
  float dy = p.y - yb;
  if (dy < -0.05 || dy > h * 2.6 + 0.05) return 0.0;
  float mx = smoothstep(x0 - 0.04, x0 + 0.05, p.x) * smoothstep(x1 + 0.04, x1 - 0.05, p.x);
  if (mx <= 0.0) return 0.0;
  float fq = clamp(0.25 / max(h, 0.01), 1.0, 6.0);
  float hh = h * (0.55 + 0.9 * noise(vec2(p.x * 2.3 * fq + seed, uTime * 0.35)));
  float yn = max(dy, 0.0) / hh;
  vec2 q = vec2((p.x + seed) * 6.0 * fq, dy * 4.2 * fq - uTime * 2.4);
  float sway = fbm(vec2(q.x * 0.3, q.y * 0.3 - uTime * 0.3)) - 0.5;
  q.x += sway * 3.2 * min(yn, 1.6);
  float n = smoothstep(0.2, 0.8, fbm(q));
  float r = 1.0 - abs(fbm(q * 1.9 + vec2(4.1, 1.3)) * 2.0 - 1.0);
  float v = (1.0 - yn * 0.6) * 1.6 - (n * 0.9 + r * 0.4) * (0.2 + yn * 0.9);
  v *= mx * k * smoothstep(-0.03, 0.015, dy);
  return clamp(v, 0.0, 1.0);
}

// Black body: deep red, orange, yellow, white at the hottest; a little of the mark's cyan at the very base.
vec3 fireColour(float v, float dy){
  vec3 c = vec3(1.25 * v, 1.05 * pow(v, 2.2), 0.9 * pow(v, 5.0));
  float base = exp(-max(dy, 0.0) * 40.0) * smoothstep(0.2, 0.6, v);
  c = mix(c, vec3(0.1, 0.75, 1.0) * (0.5 + v), base * 0.28);
  return c;
}

void main(){
  vec2 p = gl_FragCoord.xy / uUnit;
  float t = uTime;
  float topY = uRes.y / uUnit;
  float aspect = uRes.x / uUnit;

  float v = 0.0; float dyMin = 1.0; vec3 glow = vec3(0.0); float ash = 0.0;

  float fb = flames(p, -0.3, aspect + 0.3, -0.02, uBedH, uBed, 0.0);
  if (fb > v) { v = fb; dyMin = p.y; }

  for (int i = 0; i < 6; i++) {
    vec4 b = uBox[i]; vec4 bp = uBoxP[i];
    if (bp.x <= 0.0) continue;
    float x0 = b.x / uUnit; float x1 = (b.x + b.z) / uUnit;
    float top = topY - b.y / uUnit; float bottom = topY - (b.y + b.w) / uUnit;
    vec2 d = max(vec2(x0 - p.x, bottom - p.y), vec2(p.x - x1, p.y - top));
    float outside = length(max(d, 0.0));
    float inside = max(-max(d.x, d.y), 0.0);
    float k = bp.x; float h = bp.y; float seed = bp.w;
    if (bp.z < 0.5) {
      // A window burning behind: flames up from its top and its sides, a warm halo.
      float f = flames(p, x0, x1, top - 0.015, h, k, seed);
      float side = flames(p, x0 - 0.01, x1 + 0.01, bottom, (top - bottom) + h * 0.6, k * 0.5, seed + 3.7);
      f = max(f, side * (1.0 - smoothstep(x0 + 0.03, x0 + 0.12, p.x) * smoothstep(x1 - 0.03, x1 - 0.12, p.x)));
      if (f > v) { v = f; dyMin = p.y - top; }
      glow += vec3(1.0, 0.40, 0.08) * k * exp(-outside * 12.0) * 0.5;
    } else if (bp.z < 1.5) {
      // Words or the mark: flames rise softly just above, no bright base line; a round glow.
      // (The box is where the flames start: put it behind the letters, which hide the base.)
      float f = flames(p, x0, x1, top, h, k * 0.8, seed);
      if (f > v) { v = f; dyMin = 1.0; }
      vec2 c = vec2((x0 + x1) * 0.5, (top + bottom) * 0.5);
      vec2 r = vec2((x1 - x0) * 0.62, max((top - bottom) * 1.3, h * 0.5));
      float e = length((p - c) / r);
      glow += vec3(1.0, 0.42, 0.08) * k * exp(-e * e * 1.6) * 0.32;
    } else {
      // Ember rims: the edges smoulder (flicker in noise), a faint warm fill, small tongues when hot.
      float fl = 0.55 + 0.75 * fbm(vec2(p.x * 26.0 - t * 0.8, p.y * 26.0 + t * 1.6));
      float isIn = step(0.00001, inside);
      float e = exp(-outside * 110.0) * 0.85 * (1.0 - isIn) + exp(-inside * 420.0) * 0.6 * isIn;
      float fill = isIn * 0.03;
      glow += mix(vec3(1.0, 0.36, 0.05), vec3(1.0, 0.68, 0.25), clamp(k * fl - 0.3, 0.0, 1.0)) * k * (e * fl + fill);
      if (h > 0.0) {
        float f = flames(p, x0, x1, top - 0.004, h, k, seed) * smoothstep(top - 0.006, top + 0.01, p.y) * 0.5;
        if (f > v) { v = f; dyMin = 1.0; }
      }
    }
  }

  // The burn front: below it the new picture (clean, a little warm), the char edge across it (ragged), the rim
  // glowing, flames licking up into the old picture above.
  if (uBurnP.y > 0.0) {
    float x0 = uBurn.x / uUnit; float x1 = (uBurn.x + uBurn.z) / uUnit;
    float top = topY - uBurn.y / uUnit; float bottom = topY - (uBurn.y + uBurn.w) / uUnit;
    float inR = step(x0, p.x) * step(p.x, x1) * step(bottom, p.y) * step(p.y, top);
    float f = topY - uBurnP.x / uUnit;
    float up = 0.010 + 0.05 * fbm(vec2(p.x * 7.0, t * 0.35));
    float dn = 0.008 + 0.014 * fbm(vec2(p.x * 11.0 + 3.0, t * 0.5));
    float y = p.y - f;
    float charA = smoothstep(-dn - 0.004, -dn, y) * (1.0 - smoothstep(up, up + 0.004, y));
    ash = max(ash, charA * inR * uBurnP.y);
    float sparkle = 0.55 + 0.7 * fbm(p * 34.0 + vec2(0.0, -t * 2.0));
    float rim = exp(-abs(y - up) * 260.0) + 0.6 * exp(-abs(y + dn) * 300.0);
    glow += vec3(1.0, 0.38, 0.05) * rim * sparkle * 0.8 * inR * uBurnP.y;
    glow += vec3(0.9, 0.25, 0.03) * exp(-max(-y, 0.0) * 30.0) * step(y, 0.0) * 0.35 * inR * uBurnP.y;
    float fl = flames(p, x0 - 0.3, x1 + 0.3, f + up - 0.012, 0.19, 0.8, 5.0) * inR * uBurnP.y;
    if (fl > v) { v = fl; dyMin = p.y - f - up; }
  }

  vec3 fire = fireColour(v, dyMin);
  if (uGround > 0.5) {
    vec2 s = vec2(p.x * 1.3, p.y * 1.6 - t * 0.12);
    float warp = fbm(s * 1.2 + t * 0.05);
    float smoke = fbm(s + warp * 1.6);
    vec3 ground = vec3(0.024, 0.031, 0.047);
    ground += vec3(0.0, 0.14, 0.18) * smoke * smoke * smoothstep(0.2, 1.0, p.y / topY) * 0.6;
    ground += vec3(0.55, 0.14, 0.02) * smoke * exp(-p.y * 2.6) * (0.25 + uBed * 0.9);
    gl_FragColor = vec4(min(ground + glow + fire, vec3(1.0)), 1.0);
  } else {
    vec3 col = fire + glow;
    float a = clamp(max(col.r, max(col.g, col.b)) * 1.15, 0.0, 1.0);
    col = min(col, vec3(a));
    // Fire over the char: premultiplied.
    vec3 ashCol = vec3(0.045, 0.022, 0.012);
    gl_FragColor = vec4(col + ashCol * ash * (1.0 - a), a + ash * (1.0 - a));
  }
}`;

/** A fire on `canvas`; draw({ t, ground, bed, bedH, boxes, burn }) in canvas px. */
export function createFire(canvas, unit) {
  const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: true, antialias: false });
  if (!gl) throw new Error('no WebGL');
  const shader = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(a);
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const u = {};
  for (const n of ['uRes', 'uUnit', 'uTime', 'uGround', 'uBed', 'uBedH', 'uBox', 'uBoxP', 'uBurn', 'uBurnP'])
    u[n] = gl.getUniformLocation(prog, n);
  const KIND = { window: 0, words: 1, ember: 2 };
  return ({ t, ground = false, bed = 0, bedH = 0.2, boxes = [], burn = null, scale = 1 }) => {
    const { width, height } = canvas;
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(u.uRes, width, height);
    gl.uniform1f(u.uUnit, unit * scale);
    gl.uniform1f(u.uTime, t);
    gl.uniform1f(u.uGround, ground ? 1 : 0);
    gl.uniform1f(u.uBed, bed);
    gl.uniform1f(u.uBedH, bedH);
    const rects = new Float32Array(24);
    const params = new Float32Array(24);
    boxes.slice(0, 6).forEach((b, i) => {
      rects.set([b.x * scale, b.y * scale, b.w * scale, b.h * scale], i * 4);
      params.set([b.k, b.flameH ?? 0, KIND[b.kind], b.seed ?? i * 7.3 + 3.1], i * 4);
    });
    gl.uniform4fv(u.uBox, rects);
    gl.uniform4fv(u.uBoxP, params);
    const r = burn?.rect ?? { x: 0, y: 0, w: 0, h: 0 };
    gl.uniform4f(u.uBurn, r.x * scale, r.y * scale, r.w * scale, r.h * scale);
    gl.uniform2f(u.uBurnP, (burn?.front ?? 0) * scale, burn ? (burn.k ?? 1) : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
}
