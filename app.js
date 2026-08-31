"use strict";

const canvas = document.getElementById("gl");
const fallback = document.getElementById("fallback");
const fbBox = fallback.querySelector(".fb-box");

window.addEventListener("error", (e) => {
  if (state.started) return;
  if (fallback.hidden) fallback.hidden = false;
  const p = document.createElement("p");
  p.style.fontSize = "11px";
  p.textContent = "Error: " + (e.message || e.error);
  fbBox.appendChild(p);
});

const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });

if (!gl) {
  fallback.hidden = false;
  throw new Error("WebGL2 unavailable");
}

const BLACKBODY_GLSL = `
vec3 blackbody(float T) {
  T = clamp(T, 1000.0, 40000.0) * 0.01;
  float r = T <= 66.0 ? 255.0 : 329.698727446 * pow(T - 60.0, -0.1332047592);
  float g = T <= 66.0 ? 99.4708025861 * log(T) - 161.1195681661
                      : 288.1221695283 * pow(T - 60.0, -0.0755148492);
  float b = T >= 66.0 ? 255.0 : (T <= 19.0 ? 0.0 : 138.5177312231 * log(T - 10.0) - 305.0447927307);
  return clamp(vec3(r, g, b) / 255.0, 0.0, 1.0);
}
vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
`;

const STAR_VERT = `#version 300 es
precision highp float;
in vec3 aDir;
in float aTemp;
in float aMag;
uniform float uGamma;
uniform mat3 uCamRot;
uniform float uTanF;
uniform float uAspect;
uniform float uDpr;
out vec3 vColor;
${BLACKBODY_GLSL}
void main() {
  vec3 n = normalize(aDir);
  float cosT = clamp(n.z, -1.0, 1.0);
  float sinT = length(n.xy);
  float g = uGamma;
  float sg = sqrt(max(g * g - 1.0, 1e-9));
  float denom = g * (1.0 - cosT) + cosT / (g + sg);
  float delta = clamp(1.0 / max(denom, 1e-9), 1e-4, 6000.0);
  float sinTp = sinT * delta / g;
  float cosTp = -1.0 + (1.0 + cosT) / ((g + sg) * denom);
  vec3 nS = vec3(n.x * sinTp, n.y * sinTp, cosTp);
  vec3 p = uCamRot * nS;
  if (p.z < 0.03) {
    gl_Position = vec4(0.0, 0.0, -3.0, 1.0);
    gl_PointSize = 0.0;
    vColor = vec3(0.0);
    return;
  }
  vec2 ndc = p.xy / (p.z * uTanF);
  ndc.x /= uAspect;
  gl_Position = vec4(ndc, 0.999, 1.0);
  float size = aMag * (0.9 + 0.4 * log2(1.0 + delta));
  gl_PointSize = clamp(size, 1.0, 30.0) * uDpr;
  vec3 col = blackbody(aTemp * delta);
  vec3 hdr = col * aMag * pow(delta, 1.7) * 0.28;
  vColor = aces(hdr);
}
`;

const STAR_FRAG = `#version 300 es
precision highp float;
in vec3 vColor;
out vec4 frag;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(c, c);
  if (r2 > 1.0) discard;
  float a = exp(-r2 * 3.0) * (1.0 - r2);
  frag = vec4(vColor * a, a);
}
`;

const SKY_VERT = `#version 300 es
precision highp float;
out vec2 vUV;
void main() {
  vec2 pos = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUV = pos;
  gl_Position = vec4(pos * 2.0 - 1.0, 0.0, 1.0);
}
`;

const SKY_FRAG = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 frag;
uniform vec2 uRes;
uniform vec3 uVelCam;
uniform float uGamma;
uniform float uBeta;
uniform float uTime;

float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash13(i);
  float n100 = hash13(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash13(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash13(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash13(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash13(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash13(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash13(i + vec3(1.0, 1.0, 1.0));
  return mix(mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
             mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y), f.z);
}
float fbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise3(p);
    p = p * 2.17 + vec3(11.5, 7.3, 3.1);
    a *= 0.5;
  }
  return v;
}
${BLACKBODY_GLSL}
void main() {
  vec2 ndc = vUV * 2.0 - 1.0;
  float aspect = uRes.x / uRes.y;
  vec3 dir = normalize(vec3(ndc.x * aspect, ndc.y, 1.0));
  vec3 vhat = normalize(uVelCam);
  float cosTp = clamp(dot(dir, vhat), -1.0, 1.0);
  float g = uGamma;
  float sg = sqrt(max(g * g - 1.0, 1e-9));
  float denom = g * (1.0 - uBeta * cosTp);
  float delta = clamp(1.0 / max(denom, 1e-9), 1e-4, 6000.0);

  vec3 perp = dir - dot(dir, vhat) * vhat;
  float pl = length(perp);
  perp = pl > 1e-5 ? perp / pl : vec3(0.0, 1.0, 0.0);
  float cosT = clamp((cosTp + uBeta) / max(1.0 + uBeta * cosTp, 1e-9), -1.0, 1.0);
  float sinT = sqrt(max(1.0 - cosT * cosT, 0.0));
  vec3 nRest = cosT * vhat + sinT * perp;

  vec3 galN = normalize(vec3(0.42, 0.88, 0.22));
  float bandDist = dot(nRest, galN);
  float band = exp(-bandDist * bandDist * 30.0);
  float detail = 1.0 / (1.0 + pow(uGamma / 25.0, 1.8));
  float neb = fbm(nRest * 3.2 + 7.0);
  float dust = fbm(nRest * 9.0 + 2.0);
  float mw = band * (0.3 + 0.7 * neb) * detail;
  vec3 mwCol = mix(vec3(0.72, 0.78, 1.0), vec3(1.0, 0.82, 0.62), dust) * mw;

  vec3 skyCol = mwCol * 0.75 + vec3(0.005, 0.007, 0.014);

  float dopplerPow = pow(delta, 1.2);
  vec3 dopCol = blackbody(6200.0 * min(delta, 30.0));
  float exposure = 2.2 / (1.0 + 0.8 * log2(max(delta, 1.0)));
  vec3 lit = skyCol * dopCol * dopplerPow * 0.9 * exposure;

  float cmbBoost = smoothstep(450.0, 950.0, uGamma);
  vec3 cmbCol = blackbody(2.725 * min(delta, 4000.0));
  float cmbI = pow(delta, 4.0) * 3e-12 * (0.35 + 2.5 * cmbBoost);
  lit += cmbCol * cmbI;

  vec3 col = aces(lit * 1.4);
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = clamp(mix(vec3(luma), col, 1.3), 0.0, 1.0);
  float vig = 1.0 - 0.30 * dot(ndc, ndc);
  col *= vig;
  col += (hash13(vec3(gl_FragCoord.xy, uTime * 60.0)) - 0.5) * 0.012;
  frag = vec4(pow(max(col, vec3(0.0)), vec3(1.0 / 2.2)), 1.0);
}
`;

function compile(type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh);
    console.error(log);
    throw new Error(log);
  }
  return sh;
}

function program(vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(p));
  }
  return p;
}

const starProg = program(STAR_VERT, STAR_FRAG);
const skyProg = program(SKY_VERT, SKY_FRAG);

const uS = {
  gamma: gl.getUniformLocation(starProg, "uGamma"),
  camRot: gl.getUniformLocation(starProg, "uCamRot"),
  tanF: gl.getUniformLocation(starProg, "uTanF"),
  aspect: gl.getUniformLocation(starProg, "uAspect"),
  dpr: gl.getUniformLocation(starProg, "uDpr"),
};
const uK = {
  res: gl.getUniformLocation(skyProg, "uRes"),
  velCam: gl.getUniformLocation(skyProg, "uVelCam"),
  gamma: gl.getUniformLocation(skyProg, "uGamma"),
  beta: gl.getUniformLocation(skyProg, "uBeta"),
  time: gl.getUniformLocation(skyProg, "uTime"),
};

const GAL_N = (() => {
  const v = [0.42, 0.88, 0.22];
  const l = Math.hypot(...v);
  return v.map((x) => x / l);
})();

const NUM_STARS = 14000;
const starData = new Float32Array(NUM_STARS * 5);
(function genStars() {
  for (let i = 0; i < NUM_STARS; i++) {
    let x = 0, y = 0, z = 0;
    do {
      x = Math.random() * 2 - 1;
      y = Math.random() * 2 - 1;
      z = Math.random() * 2 - 1;
    } while (x * x + y * y + z * z > 1 || (x === 0 && y === 0 && z === 0));
    let d = [x, y, z];
    const l = Math.hypot(...d);
    d = d.map((v) => v / l);
    const isBand = Math.random() < 0.62;
    if (isBand) {
      const proj = d[0] * GAL_N[0] + d[1] * GAL_N[1] + d[2] * GAL_N[2];
      const spread = 0.14;
      d = d.map((v, j) => v - proj * GAL_N[j] + GAL_N[j] * proj * spread * 6 * Math.random());
      const l2 = Math.hypot(...d);
      d = d.map((v) => v / l2);
    }
    const temp = 2500 + 12000 * Math.pow(Math.random(), 3);
    const mag = 0.5 + 1.7 * Math.pow(Math.random(), 2.4);
    const o = i * 5;
    starData[o] = d[0];
    starData[o + 1] = d[1];
    starData[o + 2] = d[2];
    starData[o + 3] = temp;
    starData[o + 4] = mag;
  }
})();

const starVAO = gl.createVertexArray();
gl.bindVertexArray(starVAO);
const starVBO = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, starVBO);
gl.bufferData(gl.ARRAY_BUFFER, starData, gl.STATIC_DRAW);
const STRIDE = 5 * 4;
const locDir = gl.getAttribLocation(starProg, "aDir");
const locTemp = gl.getAttribLocation(starProg, "aTemp");
const locMag = gl.getAttribLocation(starProg, "aMag");
gl.enableVertexAttribArray(locDir);
gl.vertexAttribPointer(locDir, 3, gl.FLOAT, false, STRIDE, 0);
gl.enableVertexAttribArray(locTemp);
gl.vertexAttribPointer(locTemp, 1, gl.FLOAT, false, STRIDE, 12);
gl.enableVertexAttribArray(locMag);
gl.vertexAttribPointer(locMag, 1, gl.FLOAT, false, STRIDE, 16);
gl.bindVertexArray(null);

const PHASE_MAX = Math.acosh(1000);
const C_OVER_A_YR = 0.9701;
const THRUST_RATE = 0.55;
const TAN_F = Math.tan((72 * Math.PI) / 360);

const state = {
  phi: 0,
  keys: new Set(),
  touchThrust: 0,
  autopilot: false,
  maxGamma: 1,
  reportShown: false,
  yaw: 0.6,
  pitch: -0.06,
  started: false,
  activePointer: null,
  lastPointer: null,
  hintFaded: false,
};

const el = {
  hud: document.getElementById("hud"),
  vel: document.getElementById("vel"),
  gamma: document.getElementById("gamma"),
  doppler: document.getElementById("doppler"),
  tau: document.getElementById("tau"),
  earth: document.getElementById("earth"),
  dist: document.getElementById("dist"),
  toast: document.getElementById("toast"),
  warning: document.getElementById("warning"),
  hint: document.getElementById("hint"),
  title: document.getElementById("title-screen"),
  start: document.getElementById("btn-start"),
  thrustBtn: document.getElementById("btn-thrust"),
  brakeBtn: document.getElementById("btn-brake"),
  report: document.getElementById("report"),
  reportBody: document.getElementById("report-body"),
  reportCopy: document.getElementById("btn-copy"),
  reportContinue: document.getElementById("btn-continue"),
  landPrompt: document.getElementById("land-prompt"),
  gammaTape: document.getElementById("gamma-tape"),
  gammaNeedle: document.getElementById("gamma-needle"),
};

const hotGlow = document.createElement("div");
hotGlow.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:9;opacity:0;background:radial-gradient(ellipse at 50% 50%, rgba(255,244,230,0.9) 0%, rgba(255,196,140,0.35) 30%, rgba(0,0,0,0) 62%);transition:opacity 0.2s;";
document.body.appendChild(hotGlow);

const milestones = [
  { beta: 0.03, text: "Ion drive engaged. The sky looks normal — for now." },
  { beta: 0.5, text: "Half light-speed. Ahead, starlight shifts blue. Behind you, red." },
  { beta: 0.9, text: "Relativistic aberration: the entire sky is compressing into a tunnel ahead." },
  { beta: 0.99, text: "γ = 7. One of your years is now seven Earth years. The tunnel narrows." },
  { beta: 0.999, text: "The headlight effect: stars ahead glare brighter by nearly δ³." },
  { gamma: 70, text: "67 light-years crossed in under five ship-years. Earth has aged 68 years without you." },
  { gamma: 250, text: "The cosmic microwave background ahead has shifted from microwaves into infrared — a furnace is forming." },
  { gamma: 600, text: "The forward sky now glows at thousands of degrees: the Big Bang's afterglow, concentrated by your speed." },
  { gamma: 995, text: "γ = 1000. Ahead, the relic glow of creation blazes like a stellar furnace — the universe's own speed limit. Brake, and go home." },
];
const WAYPOINTS = [
  { ly: 4.246, name: "Proxima Centauri" },
  { ly: 8.6, name: "Sirius" },
  { ly: 25.0, name: "Vega" },
  { ly: 433, name: "Polaris" },
];
let waypointIdx = 0;
let milestoneIdx = 0;

let toastTimer = null;
const toastQueue = [];
let toastActive = false;
function showToast(text, ms) {
  if (toastQueue.length >= 2) toastQueue.shift();
  toastQueue.push([text, ms || (toastQueue.length ? 2800 : 4600)]);
  if (!toastActive) nextToast();
}
function nextToast() {
  const item = toastQueue.shift();
  if (!item) { toastActive = false; return; }
  toastActive = true;
  el.toast.textContent = item[0];
  el.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.toast.hidden = true;
    setTimeout(nextToast, 350);
  }, item[1]);
}

let shareText = "";
function showReport() {
  const phi = state.phi;
  const beta = Math.tanh(phi);
  const gamma = Math.cosh(phi);
  const tau = phi * C_OVER_A_YR;
  const tEarth = Math.sinh(phi) * C_OVER_A_YR;
  const dEarth = (gamma - 1) * C_OVER_A_YR;
  const maxGamma = state.maxGamma;
  const maxBeta = Math.tanh(Math.acosh(maxGamma));
  const tauMax = Math.acosh(maxGamma) * C_OVER_A_YR;
  const earthMax = Math.sinh(Math.acosh(maxGamma)) * C_OVER_A_YR;
  el.reportBody.innerHTML =
    "Top speed <b>" + maxBeta.toFixed(6) + " c</b> (γ = " + Math.round(maxGamma) + ").<br>" +
    "You aged <b>" + tauMax.toFixed(1) + " years</b>. Earth aged <b>" +
    Math.round(earthMax).toLocaleString() + " years</b>.<br>" +
    "Distance behind you: <b>" + dEarth.toFixed(0) + " light-years</b> (Earth frame).<br>" +
    "The stars you passed are " + Math.round(earthMax - tauMax) + " years older now.";
  shareText = "I aged " + tauMax.toFixed(1) + " years. Earth aged " + Math.round(earthMax).toLocaleString() +
    ". I hit " + (maxBeta * 100).toFixed(4) + "% of light speed in a browser tab — real special relativity, rendered live in a WebGL shader. Fly it: " + location.href;
  el.report.hidden = false;
}
el.reportCopy.addEventListener("click", () => {
  const done = () => { el.reportCopy.textContent = "COPIED ✓"; setTimeout(() => { el.reportCopy.textContent = "COPY SHARE TEXT"; }, 2200); };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(shareText).then(done, () => fallbackCopy());
  } else fallbackCopy();
  function fallbackCopy() {
    const ta = document.createElement("textarea");
    ta.value = shareText;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); done(); } catch (e) { /* noop */ }
    ta.remove();
  }
});
el.reportContinue.addEventListener("click", () => {
  el.report.hidden = true;
});

const audio = { ctx: null, osc1: null, osc2: null, gain: null, noise: null, filter: null };
function initAudio() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const gain = ctx.createGain();
    gain.gain.value = 0.035;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 220;
    const o1 = ctx.createOscillator();
    o1.type = "sawtooth";
    o1.frequency.value = 48;
    const o2 = ctx.createOscillator();
    o2.type = "sawtooth";
    o2.frequency.value = 48.6;
    o1.connect(filter);
    o2.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    o1.start();
    o2.start();
    audio.ctx = ctx;
    audio.osc1 = o1;
    audio.osc2 = o2;
    audio.gain = gain;
    audio.filter = filter;
  } catch (e) {
    console.warn("audio unavailable", e);
  }
}
function updateAudio(deltaAhead, gamma) {
  if (!audio.ctx) return;
  const t = audio.ctx.currentTime;
  const pitch = Math.min(1 + (deltaAhead - 1) * 0.25, 14);
  const base = 48 * Math.pow(pitch, 0.5);
  audio.osc1.frequency.setTargetAtTime(base, t, 0.15);
  audio.osc2.frequency.setTargetAtTime(base * 1.013, t, 0.15);
  audio.filter.frequency.setTargetAtTime(Math.min(180 + gamma * 2.2, 4000), t, 0.2);
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
  const w = Math.floor(window.innerWidth * dpr);
  const h = Math.floor(window.innerHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
}
window.addEventListener("resize", resize);
resize();

const isTouch = "ontouchstart" in window || navigator.maxTouchPoints > 0;
if (isTouch) document.body.classList.add("touch");

window.addEventListener("keydown", (e) => {
  if (!state.started) return;
  if (e.code === "KeyW" || e.code === "ArrowUp") { state.keys.add("fwd"); e.preventDefault(); }
  if (e.code === "KeyS" || e.code === "ArrowDown") { state.keys.add("rev"); e.preventDefault(); }
  state.autopilot = false;
});
window.addEventListener("keyup", (e) => {
  state.keys.delete("fwd");
  state.keys.delete("rev");
});
window.addEventListener("blur", () => {
  state.keys.clear();
  state.touchThrust = 0;
  state.lastPointer = null;
});

canvas.addEventListener("pointerdown", (e) => {
  if (state.activePointer !== null) return;
  state.activePointer = e.pointerId;
  state.lastPointer = [e.clientX, e.clientY];
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerId !== state.activePointer || !state.lastPointer) return;
  const dx = e.clientX - state.lastPointer[0];
  const dy = e.clientY - state.lastPointer[1];
  state.lastPointer = [e.clientX, e.clientY];
  state.yaw -= dx * 0.0032;
  state.pitch = Math.max(-1.35, Math.min(1.35, state.pitch - dy * 0.0032));
});
function endDrag(e) {
  if (state.activePointer !== null && e.pointerId !== state.activePointer) return;
  state.activePointer = null;
  state.lastPointer = null;
}
window.addEventListener("pointerup", endDrag);
window.addEventListener("pointercancel", endDrag);

function bindHold(btn, dir) {
  const on = (e) => { e.preventDefault(); state.touchThrust = dir; state.autopilot = false; };
  const off = () => { if (state.touchThrust === dir) state.touchThrust = 0; };
  btn.addEventListener("pointerdown", on);
  btn.addEventListener("pointerup", off);
  btn.addEventListener("pointercancel", off);
  btn.addEventListener("pointerleave", off);
}
bindHold(el.thrustBtn, 1);
bindHold(el.brakeBtn, -1);

el.start.addEventListener("click", () => {
  el.title.classList.add("gone");
  el.hud.hidden = false;
  state.started = true;
  state.autopilot = true;
  initAudio();
  showToast("Accelerating automatically — take the controls any time.", 4500);
  setTimeout(() => {
    el.hint.classList.add("faded");
  }, 9000);
});

function camRotMatrix(yaw, pitch) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  return new Float32Array([
    cy, sp * sy, -cp * sy,
    0, cp, sp,
    sy, -sp * cy, cp * cy,
  ]);
}

function fmt(n, digits) {
  return n.toFixed(digits);
}

let lastT = performance.now();
let hudTimer = 0;
const hudInterval = 0.1;

function frame(now) {
  const dt = Math.min((now - lastT) / 1000, 0.1);
  lastT = now;

  const keyThrust = state.keys.has("fwd") ? 1 : state.keys.has("rev") ? -1 : 0;
  const boost = state.phi < 1.5 ? 2.2 : 1.0;
  const thrust = keyThrust || state.touchThrust || (state.autopilot ? 0.55 * boost : 0);
  state.phi = Math.max(0, Math.min(PHASE_MAX, state.phi + thrust * THRUST_RATE * dt));
  if (!state.started) state.yaw += dt * 0.008;

  const beta = Math.tanh(state.phi);
  const gamma = Math.cosh(state.phi);
  const deltaAhead = gamma * (1 + beta);

  const camRot = camRotMatrix(state.yaw, state.pitch);
  const velCam = [
    camRot[2], camRot[5], camRot[8],
  ];

  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);

  gl.useProgram(skyProg);
  gl.bindVertexArray(null);
  gl.uniform2f(uK.res, canvas.width, canvas.height);
  gl.uniform3f(uK.velCam, velCam[0], velCam[1], velCam[2]);
  gl.uniform1f(uK.gamma, gamma);
  gl.uniform1f(uK.beta, beta);
  gl.uniform1f(uK.time, now / 1000);
  gl.drawArrays(gl.TRIANGLES, 0, 3);

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);

  gl.useProgram(starProg);
  gl.bindVertexArray(starVAO);
  gl.uniform1f(uS.gamma, gamma);
  gl.uniformMatrix3fv(uS.camRot, false, camRot);
  gl.uniform1f(uS.tanF, TAN_F);
  gl.uniform1f(uS.aspect, canvas.width / canvas.height);
  gl.uniform1f(uS.dpr, Math.min(window.devicePixelRatio || 1, 1.75));
  gl.drawArrays(gl.POINTS, 0, NUM_STARS);

  gl.bindVertexArray(null);

  state.maxGamma = Math.max(state.maxGamma, gamma);

  hudTimer += dt;
  if (hudTimer > 0.1) {
    hudTimer = 0;
    el.vel.textContent = beta.toFixed(6) + " c";
    el.gamma.textContent = gamma < 10 ? gamma.toFixed(2) : gamma.toFixed(0);
    el.doppler.textContent = deltaAhead < 10 ? deltaAhead.toFixed(2) : Math.round(deltaAhead).toString();
    const tau = state.phi * C_OVER_A_YR;
    const tEarth = Math.sinh(state.phi) * C_OVER_A_YR;
    const dEarth = (gamma - 1) * C_OVER_A_YR;
    const dShip = Math.log(Math.cosh(state.phi)) * C_OVER_A_YR;
    el.tau.textContent = tau.toFixed(2) + " yr";
    el.earth.textContent = tEarth < 1000 ? tEarth.toFixed(2) + " yr" : Math.round(tEarth).toLocaleString() + " yr";
    el.dist.textContent = dEarth.toFixed(1) + " / " + dShip.toFixed(1) + " ly";
    updateAudio(deltaAhead, gamma);

    while (milestoneIdx < milestones.length) {
      const m = milestones[milestoneIdx];
      if ((m.beta !== undefined && beta >= m.beta) || (m.gamma !== undefined && gamma >= m.gamma)) {
        showToast(m.text, 4800);
        milestoneIdx++;
      } else break;
    }

    while (waypointIdx < WAYPOINTS.length) {
      const w = WAYPOINTS[waypointIdx];
      if (dEarth >= w.ly) {
        showToast("WAYPOINT — " + w.name + " (" + w.ly + " ly): passed. Ship time " + tau.toFixed(1) + " yr; Earth " + tEarth.toFixed(1) + " yr.", 5200);
        waypointIdx++;
      } else break;
    }

    if (!state.reportShown && state.maxGamma >= 995) {
      if (gamma < 10) {
        state.reportShown = true;
        el.landPrompt.hidden = true;
        showReport();
      } else {
        if (el.landPrompt.hidden && !state.landPromptShown) {
          state.landPromptShown = true;
          el.landPrompt.hidden = false;
        }
        state.wallTime = (state.wallTime || 0) + hudInterval;
        if (state.wallTime > 20) {
          state.reportShown = true;
          el.landPrompt.hidden = true;
          showReport();
        }
      }
    }

    const warnOn = gamma >= 450;
    el.warning.hidden = !warnOn;
    const glow = Math.max(0, Math.min(1, (gamma - 250) / 750));
    hotGlow.style.opacity = (glow * 0.8).toFixed(2);

    const tapeFrac = Math.min(Math.log10(Math.max(gamma, 1)) / 3, 1);
    el.gammaNeedle.style.left = (tapeFrac * 100).toFixed(1) + "%";
    el.gammaTape.style.opacity = 0.85;
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
