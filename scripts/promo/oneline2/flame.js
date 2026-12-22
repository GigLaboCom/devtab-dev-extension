/* global document -- a module of a page */
// A module of ./composition.html: letters that burn. The noise and the domain warping are those of ../fire/fire-gl.js;
// here the fuel is the shape of a line of text: a pixel is lit by the letters under it, looked up along a path that
// sways as the gas rises, so tongues grow out of strokes and not out of a box. In this film red is what breaks, so the
// flame has the mark's colours: cyan, green, lime, white where it is hottest. Drawn from t alone.

const VERT = `attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }`;
const FRAG = `
precision highp float;
uniform vec2 uSize;     // the canvas, px
uniform float uPx;      // canvas px per frame px
uniform vec2 uAt;       // the canvas's left top corner in the frame
uniform vec3 uText;     // the text's left top corner in the frame, frame px per text px
uniform vec2 uBox;      // the text's size, text px
uniform vec2 uPad;      // empty text px about the text in the texture
uniform float uTime;
uniform float uFront;   // how far along the text the fire has run, text px
uniform float uK;
uniform sampler2D uMask;

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p){
  float v = 0.0; float a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return v / 0.94;
}
// The letters, and higher up their soft shape (the lower half of the texture): strokes join into tongues.
float fuel(vec2 q, float s){
  vec2 uv = (q + uPad) / (uBox + 2.0 * uPad);
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 0.0;
  float sharp = texture2D(uMask, vec2(uv.x, uv.y * 0.5)).a;
  float soft = min(texture2D(uMask, vec2(uv.x, 0.5 + uv.y * 0.5)).a * 1.7, 1.0);
  return mix(sharp, soft, smoothstep(0.0, 0.3, s)) * smoothstep(0.0, 26.0, uFront - q.x);
}
vec3 hue(float x){
  float u = clamp(x / uBox.x, 0.0, 1.0);
  vec3 cyan = vec3(0.0, 0.80, 1.0); vec3 green = vec3(0.10, 0.96, 0.52); vec3 lime = vec3(0.66, 1.0, 0.18);
  return u < 0.5 ? mix(cyan, green, u * 2.0) : mix(green, lime, u * 2.0 - 1.0);
}
void main(){
  vec2 frame = uAt + vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y) / uPx;
  vec2 q = (frame - uText.xy) / uText.z;
  float t = uTime;
  // Hotter where the front is running.
  float burst = exp(-abs(uFront - q.x) / 34.0) * step(uFront, uBox.x + 60.0);
  float reach = 50.0 * (0.45 + 1.0 * noise(vec2(q.x * 0.035, t * 1.1))) * (1.0 + 0.8 * burst);
  float n = fbm(vec2(q.x * 0.075, q.y * 0.042 + t * 3.0));
  float w = fbm(vec2(q.x * 0.035 + 7.0, q.y * 0.034 + t * 1.8)) - 0.5;
  float f = 0.0;
  for (int i = 0; i < 72; i++) {
    float s = float(i) / 71.0;
    vec2 from = q + vec2((w * 44.0 + (n - 0.5) * 14.0) * s, s * reach);
    float live = smoothstep(s * 0.95 - 0.28, s * 0.95 + 0.22, n);
    f = max(f, fuel(from, s) * live * pow(1.0 - s, 0.8));
  }
  // Among the letters themselves the flame is darker: they are to be read.
  f *= uK * (1.0 - 0.42 * smoothstep(-1.0, 5.0, q.y));
  vec3 h = hue(q.x);
  vec3 col = mix(vec3(0.0, 0.16, 0.24), h, smoothstep(0.1, 0.55, f)) * smoothstep(0.0, 0.35, f) * (0.35 + 0.85 * f);
  col += vec3(0.75, 1.0, 0.9) * pow(f, 3.5) * 0.6;
  // The light it throws on the screen about it.
  vec2 lit = vec2(min(uBox.x, max(uFront, 0.0)), uBox.y);
  vec2 d = max(vec2(-q.x, -q.y), q - lit); d = max(d, 0.0);
  float flick = 0.85 + 0.3 * noise(vec2(t * 7.0, q.x * 0.01));
  col += h * exp(-length(d) / 26.0) * 0.17 * uK * flick * smoothstep(0.0, 30.0, uFront);
  // Sparks: each is born on a letter, rises, sways and goes out; its place is a formula of its age.
  for (int i = 0; i < 44; i++) {
    float id = float(i);
    float life = 0.7 + 0.8 * hash(vec2(id, 1.0));
    float turn = t / life + hash(vec2(id, 2.0));
    float age = fract(turn); float no = floor(turn);
    float x = hash(vec2(id, no + 3.0)) * uBox.x;
    if (uFront - age * life * 160.0 < x) continue;
    vec2 at = vec2(x + (noise(vec2(id * 3.1, age * 3.0)) - 0.5) * 40.0 * age, 6.0 - (34.0 + 62.0 * hash(vec2(id, 5.0))) * age);
    float r = length((q - at) * vec2(1.0, 0.72));
    float size = 0.95 * (1.0 - age * 0.6);
    col += (h * 0.8 + 0.35) * (smoothstep(size, size * 0.3, r) + 0.16 * exp(-r / 2.4)) * (1.0 - age) * uK;
  }
  gl_FragColor = vec4(min(col, vec3(1.0)), 1.0);
}`;

/** A flame on `canvas` (its CSS box `at`, frame px) that burns `text`; `font` and `advance` (none: set as a word) are the text's own. */
export const createFlame = (canvas, { at, px, text, font, advance, line, baseline }) => {
  canvas.width = Math.round(at.w * px);
  canvas.height = Math.round(at.h * px);
  const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, alpha: false, antialias: false });
  if (!gl) throw new Error('no WebGL');
  const prog = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERT],
    [gl.FRAGMENT_SHADER, FRAG],
  ]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(prog, 0, 'a');
  gl.vertexAttribPointer(gl.getAttribLocation(prog, 'a'), 2, gl.FLOAT, false, 0, 0);
  const measure = document.createElement('canvas').getContext('2d');
  measure.font = font;
  const box = [advance ? text.length * advance : measure.measureText(text).width, line];
  const pad = [12, 12];
  const SCALE = 3;
  const mask = document.createElement('canvas');
  mask.width = (box[0] + 2 * pad[0]) * SCALE;
  const tall = Math.round((box[1] + 2 * pad[1]) * SCALE);
  mask.height = 2 * tall;
  const g = mask.getContext('2d');
  for (const [n, blur] of [0.8, 3].entries()) {
    g.setTransform(SCALE, 0, 0, SCALE, 0, n * tall);
    g.font = font;
    g.filter = `blur(${blur * SCALE}px)`;
    if (advance) [...text].forEach((c, i) => g.fillText(c, pad[0] + i * advance, pad[1] + baseline));
    else g.fillText(text, pad[0], pad[1] + baseline);
  }
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask);
  for (const [name, value] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ])
    gl.texParameteri(gl.TEXTURE_2D, name, value);
  const u = name => gl.getUniformLocation(prog, name);
  gl.uniform2f(u('uSize'), canvas.width, canvas.height);
  gl.uniform1f(u('uPx'), px);
  gl.uniform2f(u('uAt'), at.x, at.y);
  gl.uniform2f(u('uBox'), ...box);
  gl.uniform2f(u('uPad'), ...pad);
  gl.viewport(0, 0, canvas.width, canvas.height);
  const [uText, uTime, uFront, uK] = ['uText', 'uTime', 'uFront', 'uK'].map(u);
  return ({ t, x, y, k, front, strength }) => {
    gl.uniform3f(uText, x, y, k);
    gl.uniform1f(uTime, t);
    gl.uniform1f(uFront, front);
    gl.uniform1f(uK, strength);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
};
