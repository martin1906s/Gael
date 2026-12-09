#!/usr/bin/env node
/**
 * Gael tone synthesizer — original alarm tones, pure Node, no dependencies.
 *
 *   node scripts/gen-sounds.mjs
 *
 * Writes 16-bit PCM mono WAV at 44.1 kHz to assets/sounds/:
 *   tone_<id>.wav  loopable alarm tones (2.5–6 s, seamless loop)
 *   chime.wav      short single notification (< 1 s)
 *   alarm.wav      copy of the default tone (backward compatibility)
 *
 * Every melody here is an original composition. Nothing imitates an existing
 * ringtone; the aim is only the aesthetic: clean, musical, airy, modern.
 *
 * Pipeline per tone:
 *   notes → voices (FM bell, marimba, glass, Karplus–Strong pluck, pad, sub)
 *   → circular mix (tails wrap, so the dry loop is perfectly periodic)
 *   → 3× tiled → Freeverb-style reverb (8 combs + 4 allpasses) → DC blocker
 *   → keep the last tile (reverb at steady state → seamless loop)
 *   → soft-knee limiter → normalize to −1 dBFS → 5 ms raised-cosine edge fades.
 */
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 44100;
const TAU = Math.PI * 2;
const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'sounds');
const PEAK = 10 ** (-1 / 20); // −1 dBFS

/** MIDI note → Hz. */
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
/** Note names → MIDI (C4 = 60). */
const N = (() => {
  const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  return (name) => {
    const [, l, acc, oct] = /^([A-G])(#|b)?(-?\d)$/.exec(name);
    return 12 * (Number(oct) + 1) + base[l] + (acc === '#' ? 1 : acc === 'b' ? -1 : 0);
  };
})();
const f = (name) => hz(N(name));

/** Deterministic PRNG (mulberry32) so builds are reproducible. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ─── Envelopes ──────────────────────────────────────────────────────────────

/** Raised-cosine attack, 0 → 1 over `a` seconds. */
const attack = (t, a) => (t >= a ? 1 : 0.5 - 0.5 * Math.cos((Math.PI * t) / a));

/** Classic ADSR evaluated at `t` for a note held `hold` seconds. */
function adsr(t, hold, { a, d, s, r }) {
  if (t < 0) return 0;
  let lvl;
  if (t < a) lvl = attack(t, a);
  else if (t < a + d) lvl = 1 - (1 - s) * (0.5 - 0.5 * Math.cos((Math.PI * (t - a)) / d));
  else lvl = s;
  if (t > hold) {
    const k = (t - hold) / r;
    lvl *= k >= 1 ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * k);
  }
  return lvl;
}

/** Fade the last `sec` of a note buffer so truncated tails never click. */
function tailFade(buf, sec = 0.04) {
  const n = Math.min(buf.length, Math.round(sec * SR));
  for (let i = 0; i < n; i++) buf[buf.length - n + i] *= 0.5 + 0.5 * Math.cos((Math.PI * i) / n);
  return buf;
}

// ─── Voices (each returns a Float64Array, roughly ±1) ───────────────────────

/**
 * FM bell: carrier : modulator ratio (e.g. 1:3.5) with a decaying index,
 * so the strike is bright and the ring settles into a pure, round tone.
 * A sine "body" at the fundamental adds warmth under the shimmer.
 */
function fmBell(freq, { len = 2.2, ratio = 3.5, index = 2.4, indexTau = 0.12, tau = 0.7, body = 0.35 } = {}) {
  const n = Math.round(len * SR);
  const out = new Float64Array(n);
  const wc = TAU * freq;
  const wm = TAU * freq * ratio;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const I = index * Math.exp(-t / indexTau) + 0.15;
    const carrier = Math.sin(wc * t + I * Math.sin(wm * t));
    const warm = body * Math.sin(wc * t) * Math.exp(-t / (tau * 1.4));
    out[i] = attack(t, 0.003) * (carrier * Math.exp(-t / tau) + warm);
  }
  return tailFade(out);
}

/** Soft marimba: sine partials 1, 3.93, 9.2 — overtones die fast. */
function marimba(freq, { len = 1.4, tau = 0.38, bright = 1 } = {}) {
  const P = [
    { r: 1, a: 1, tau },
    { r: 3.93, a: 0.28 * bright, tau: tau * 0.18 },
    { r: 9.2, a: 0.07 * bright, tau: tau * 0.05 },
  ];
  const n = Math.round(len * SR);
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let s = 0;
    for (const p of P) s += p.a * Math.exp(-t / p.tau) * Math.sin(TAU * freq * p.r * t);
    out[i] = attack(t, 0.004) * s;
  }
  return tailFade(out);
}

/**
 * Glass / celesta: inharmonic bar partials with a hair of detune on the
 * fundamental so it gently beats ("shimmer") as it decays.
 */
function glass(freq, { len = 2.4, tau = 0.9 } = {}) {
  const P = [
    { r: 1, a: 1, tau },
    { r: 1.0021, a: 0.5, tau: tau * 0.9 },
    { r: 2.756, a: 0.32, tau: tau * 0.35 },
    { r: 5.404, a: 0.12, tau: tau * 0.14 },
    { r: 8.933, a: 0.05, tau: tau * 0.06 },
  ];
  const n = Math.round(len * SR);
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let s = 0;
    for (const p of P) s += p.a * Math.exp(-t / p.tau) * Math.sin(TAU * freq * p.r * t);
    out[i] = attack(t, 0.002) * s * 0.66;
  }
  return tailFade(out);
}

/**
 * Warm pluck: Karplus–Strong with an allpass fractional delay for exact
 * tuning, a low-passed noise burst for a soft (not twangy) excitation.
 */
function pluck(freq, { len = 1.6, loss = 0.996, soft = 0.4, seed = 7 } = {}) {
  const rand = rng(seed + Math.round(freq));
  const P = SR / freq;
  const D = Math.floor(P - 0.5 - 1e-6);
  const d = P - 0.5 - D;
  const C = (1 - d) / (1 + d);
  const line = new Float64Array(D);
  let lp = 0;
  for (let i = 0; i < D; i++) {
    lp += soft * (rand() * 2 - 1 - lp);
    line[i] = lp;
  }
  let mean = 0;
  for (const v of line) mean += v / D;
  for (let i = 0; i < D; i++) line[i] -= mean;

  const n = Math.round(len * SR);
  const out = new Float64Array(n);
  let idx = 0;
  let prev = 0;
  let apX = 0;
  let apY = 0;
  for (let i = 0; i < n; i++) {
    const cur = line[idx];
    const avg = 0.5 * (cur + prev);
    prev = cur;
    const ap = C * avg + apX - C * apY;
    apX = avg;
    apY = ap;
    line[idx] = ap * loss;
    idx = (idx + 1) % D;
    out[i] = cur * attack(i / SR, 0.002);
  }
  return tailFade(normalizeTo(out, 1));
}

/**
 * Soft pad: three detuned band-limited saws (additive, so no aliasing)
 * through a one-pole low-pass, shaped by a slow ADSR.
 */
function pad(freq, { hold = 2.4, a = 0.8, d = 0.6, s = 0.75, r = 1.2, cutoff = 1600, detune = 7 } = {}) {
  const len = hold + r + 0.05;
  const n = Math.round(len * SR);
  const out = new Float64Array(n);
  const cents = [-detune, 0, detune];
  const K = (fr) => Math.max(1, Math.floor(7000 / fr));
  const phases = [0.13, 0.57, 0.81];
  for (let v = 0; v < 3; v++) {
    const fr = freq * 2 ** (cents[v] / 1200);
    const k = K(fr);
    for (let h = 1; h <= k; h++) {
      const w = TAU * fr * h;
      const amp = 1 / h / 3;
      const ph = phases[v] * h * TAU;
      for (let i = 0; i < n; i++) out[i] += amp * Math.sin(w * (i / SR) + ph);
    }
  }
  const g = 1 - Math.exp((-TAU * cutoff) / SR);
  let y = 0;
  for (let i = 0; i < n; i++) {
    y += g * (out[i] - y);
    out[i] = y * adsr(i / SR, hold, { a, d, s, r });
  }
  return out;
}

/** Sub pulse: a short sine thump with a tiny downward pitch glide. */
function sub(freq, { len = 0.5, tau = 0.11 } = {}) {
  const n = Math.round(len * SR);
  const out = new Float64Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const fr = freq * (1 + 0.25 * Math.exp(-t / 0.02));
    ph += (TAU * fr) / SR;
    out[i] = attack(t, 0.004) * Math.exp(-t / tau) * Math.sin(ph);
  }
  return tailFade(out);
}

// ─── Mixing, effects, mastering ─────────────────────────────────────────────

function normalizeTo(buf, peak) {
  let max = 0;
  for (const v of buf) max = Math.max(max, Math.abs(v));
  const k = max > 0 ? peak / max : 1;
  for (let i = 0; i < buf.length; i++) buf[i] *= k;
  return buf;
}

/** Mix note buffers into a loop of `len` seconds; tails wrap around (circular). */
function mixLoop(len, notes) {
  const n = Math.round(len * SR);
  const buf = new Float64Array(n);
  for (const { at, gain = 1, sig } of notes) {
    const start = Math.round(at * SR);
    for (let i = 0; i < sig.length; i++) buf[(start + i) % n] += gain * sig[i];
  }
  return buf;
}

/** Mix into a plain (non-looping) buffer. */
function mixOnce(len, notes) {
  const n = Math.round(len * SR);
  const buf = new Float64Array(n);
  for (const { at, gain = 1, sig } of notes) {
    const start = Math.round(at * SR);
    for (let i = 0; i < sig.length && start + i < n; i++) buf[start + i] += gain * sig[i];
  }
  return buf;
}

/** Mono Freeverb (Jezar): 8 damped feedback combs in parallel → 4 allpasses in series. */
function reverb(input, { mix = 0.18, room = 0.8, damp = 0.35, predelay = 0.012 } = {}) {
  const combLens = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
  const apLens = [556, 441, 341, 225];
  const combs = combLens.map((l) => ({ buf: new Float64Array(l), i: 0, store: 0 }));
  const aps = apLens.map((l) => ({ buf: new Float64Array(l), i: 0 }));
  const pd = Math.max(1, Math.round(predelay * SR));
  const pre = new Float64Array(pd);
  let pi = 0;
  const out = new Float64Array(input.length);
  for (let n = 0; n < input.length; n++) {
    const x = pre[pi];
    pre[pi] = input[n] * 0.015;
    pi = (pi + 1) % pd;
    let acc = 0;
    for (const c of combs) {
      const y = c.buf[c.i];
      c.store = y * (1 - damp) + c.store * damp;
      c.buf[c.i] = x + c.store * room;
      c.i = (c.i + 1) % c.buf.length;
      acc += y;
    }
    for (const a of aps) {
      const b = a.buf[a.i];
      const y = -acc + b;
      a.buf[a.i] = acc + b * 0.5;
      a.i = (a.i + 1) % a.buf.length;
      acc = y;
    }
    out[n] = input[n] * (1 - mix * 0.5) + acc * mix * 3;
  }
  return out;
}

/** One-pole DC blocker (~10 Hz). */
function dcBlock(buf) {
  const R = 1 - (TAU * 10) / SR;
  let x1 = 0;
  let y1 = 0;
  for (let i = 0; i < buf.length; i++) {
    const y = buf[i] - x1 + R * y1;
    x1 = buf[i];
    y1 = y;
    buf[i] = y;
  }
  return buf;
}

/**
 * Soft-knee limiter (stateless waveshaper, so it can't break the loop):
 * linear below the knee, smoothly saturating above it.
 */
function softLimit(buf, knee = 0.7) {
  normalizeTo(buf, 1);
  const room = 1 - knee;
  for (let i = 0; i < buf.length; i++) {
    const x = buf[i];
    const a = Math.abs(x);
    if (a > knee) buf[i] = Math.sign(x) * (knee + room * Math.tanh((a - knee) / room));
  }
  return buf;
}

/** 5 ms raised-cosine fade in and out. */
function edgeFades(buf, sec = 0.005) {
  const n = Math.round(sec * SR);
  for (let i = 0; i < n; i++) {
    const g = 0.5 - 0.5 * Math.cos((Math.PI * i) / n);
    buf[i] *= g;
    buf[buf.length - 1 - i] *= g;
  }
  return buf;
}

/** Two cascaded one-pole low-passes: takes the glassy edge off FM sidebands. */
function air(buf, cutoff = 11000) {
  const g = 1 - Math.exp((-TAU * cutoff) / SR);
  let a = 0;
  let b = 0;
  for (let i = 0; i < buf.length; i++) {
    a += g * (buf[i] - a);
    b += g * (a - b);
    buf[i] = b;
  }
  return buf;
}

/** Seam jump of the last loop before edge fades (for the analysis printout). */
let lastSeam = 0;

/** Full chain for a seamless loop. */
function masterLoop(dry, { verb = {}, knee = 0.7, cutoff = 11000 } = {}) {
  const n = dry.length;
  const tiled = new Float64Array(n * 3);
  for (let k = 0; k < 3; k++) tiled.set(dry, k * n);
  const wet = dcBlock(reverb(air(tiled, cutoff), verb));
  // Continuity check: the sample after this loop is the first of the next tile.
  const loop = normalizeTo(softLimit(wet.slice(2 * n), knee), PEAK);
  const prevTail = normalizeTo(softLimit(wet.slice(n, 2 * n), knee), PEAK);
  lastSeam = Math.abs(prevTail[n - 1] - loop[0]);
  return edgeFades(loop);
}

/** Chain for a one-shot sound (fades out naturally). */
function masterOnce(dry, { verb = {}, knee = 0.8, fadeOut = 0.15 } = {}) {
  const out = dcBlock(reverb(air(dry), verb));
  softLimit(out, knee);
  const n = Math.round(fadeOut * SR);
  for (let i = 0; i < n; i++) out[out.length - n + i] *= 0.5 + 0.5 * Math.cos((Math.PI * i) / n);
  return edgeFades(normalizeTo(out, PEAK * 0.8));
}

function toWav(buf) {
  const dataBytes = buf.length * 2;
  const out = Buffer.alloc(44 + dataBytes);
  out.write('RIFF', 0);
  out.writeUInt32LE(36 + dataBytes, 4);
  out.write('WAVE', 8);
  out.write('fmt ', 12);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20); // PCM
  out.writeUInt16LE(1, 22); // mono
  out.writeUInt32LE(SR, 24);
  out.writeUInt32LE(SR * 2, 28);
  out.writeUInt16LE(2, 32);
  out.writeUInt16LE(16, 34);
  out.write('data', 36);
  out.writeUInt32LE(dataBytes, 40);
  for (let i = 0; i < buf.length; i++) {
    const v = Math.max(-1, Math.min(1, buf[i]));
    out.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  return out;
}

// ─── Compositions (all original) ────────────────────────────────────────────

/** Small onset offset so the 5 ms fade-in never touches an attack. */
const O = 0.012;

const TONES = {
  /** Rising FM-bell arpeggio, major 9th; second bar answers on the relative minor 9th. */
  amanecer() {
    const up1 = ['D5', 'F#5', 'A5', 'C#6', 'E6'];
    const up2 = ['B4', 'D5', 'F#5', 'A5', 'C#6'];
    const notes = [];
    up1.forEach((m, i) => notes.push({ at: O + i * 0.13, gain: 0.75 + i * 0.06, sig: fmBell(f(m), { tau: 0.8 }) }));
    notes.push({ at: O + 0.9, gain: 0.35, sig: fmBell(f('A6'), { tau: 0.5, index: 1.4 }) });
    up2.forEach((m, i) => notes.push({ at: O + 2 + i * 0.13, gain: 0.75 + i * 0.06, sig: fmBell(f(m), { tau: 0.8 }) }));
    notes.push({ at: O + 2.9, gain: 0.35, sig: fmBell(f('F#6'), { tau: 0.5, index: 1.4 }) });
    return masterLoop(mixLoop(4, notes), { verb: { mix: 0.2, room: 0.82 } });
  },

  /** Glass-celesta sparkle in A major pentatonic, high and airy. */
  cristal() {
    const seq = [
      ['E6', 0.0], ['A6', 0.18], ['C#7', 0.36], ['B6', 0.54], ['F#6', 0.9],
      ['E7', 1.26], ['C#7', 1.44], ['A6', 1.62], ['B6', 2.16], ['E6', 2.34],
    ];
    const notes = seq.map(([m, t], i) => ({
      at: O + t,
      gain: 0.55 + ((i * 37) % 10) / 30,
      sig: glass(f(m), { tau: 0.75 }),
    }));
    return masterLoop(mixLoop(3.2, notes), { verb: { mix: 0.26, room: 0.84, damp: 0.25 } });
  },

  /** Beacon: two pure pings a fifth apart, generous space, long room. */
  faro() {
    const ping = (m, g) => fmBell(f(m), { ratio: 2, index: 0.8, indexTau: 0.05, tau: 0.9, body: 0.6, len: 2.6 });
    const notes = [
      { at: O, gain: 1, sig: ping('E5') },
      { at: O + 0.32, gain: 0.8, sig: ping('B5') },
      { at: O + 0.02, gain: 0.25, sig: sub(f('E3'), { tau: 0.18 }) },
    ];
    return masterLoop(mixLoop(3, notes), { verb: { mix: 0.32, room: 0.86, damp: 0.3, predelay: 0.03 } });
  },

  /** Soft marimba ostinato in G, lilting 6/8. */
  brisa() {
    const bar1 = ['G5', 'D6', 'B5', 'D6', 'E6', 'D6'];
    const bar2 = ['G5', 'D6', 'B5', 'D6', 'A5', 'B5'];
    const e = 0.18;
    const notes = [];
    [...bar1, ...bar2].forEach((m, i) =>
      notes.push({ at: O + i * e + (i >= 6 ? e * 2 : 0), gain: i % 3 === 0 ? 1 : 0.72, sig: marimba(f(m)) }),
    );
    notes.push({ at: O, gain: 0.45, sig: marimba(f('G4'), { tau: 0.6, bright: 0.5 }) });
    notes.push({ at: O + 8 * e, gain: 0.45, sig: marimba(f('E4'), { tau: 0.6, bright: 0.5 }) });
    return masterLoop(mixLoop(16 * e, notes), { verb: { mix: 0.16, room: 0.78 } });
  },

  /** Pulsing pluck sequence, F# minor add9, with a soft sub on each bar. */
  orbita() {
    const s = 0.125;
    const pat = ['F#4', 'C#5', 'G#5', 'A5', 'C#6', 'A5', 'G#5', 'C#5', 'D4', 'A4', 'E5', 'F#5', 'A5', 'F#5', 'E5', 'A4'];
    const notes = pat.map((m, i) => ({ at: O + i * s * 2, gain: i % 4 === 0 ? 1 : 0.7, sig: pluck(f(m), { seed: i }) }));
    pat.forEach((m, i) => {
      if (i % 2 === 1) notes.push({ at: O + i * s * 2 + s, gain: 0.32, sig: pluck(f(m) * 2, { seed: 40 + i, loss: 0.993 }) });
    });
    notes.push({ at: O, gain: 0.5, sig: sub(f('F#2'), { tau: 0.16 }) });
    notes.push({ at: O + 2, gain: 0.5, sig: sub(f('D2'), { tau: 0.16 }) });
    return masterLoop(mixLoop(4, notes), { verb: { mix: 0.18, room: 0.8 } });
  },

  /** Urgent but elegant tri-pulse for heavy sleepers. */
  pulso() {
    const tri = (t0, a, b) => [
      { at: t0, gain: 1, sig: fmBell(f(a), { ratio: 3.5, index: 2.1, tau: 0.25, len: 0.9 }) },
      { at: t0 + 0.11, gain: 0.9, sig: fmBell(f(a), { ratio: 3.5, index: 2.1, tau: 0.25, len: 0.9 }) },
      { at: t0 + 0.22, gain: 1, sig: fmBell(f(b), { ratio: 3.5, index: 2.1, tau: 0.35, len: 1.1 }) },
      { at: t0, gain: 0.55, sig: sub(f('A2'), { tau: 0.09 }) },
    ];
    const notes = [...tri(O, 'A5', 'E6'), ...tri(O + 0.8, 'A5', 'E6'), ...tri(O + 1.6, 'C#6', 'A6')];
    return masterLoop(mixLoop(2.4, notes), { verb: { mix: 0.12, room: 0.72 }, knee: 0.55 });
  },

  /** Pad swell (Dmaj9 → Bm11) under sparse FM bells. */
  horizonte() {
    const chordA = ['D4', 'A4', 'C#5', 'E5', 'F#5'];
    const chordB = ['B3', 'F#4', 'A4', 'D5', 'E5'];
    const notes = [];
    chordA.forEach((m) => notes.push({ at: O, gain: 0.28, sig: pad(f(m), { hold: 2.6 }) }));
    chordB.forEach((m) => notes.push({ at: O + 3, gain: 0.28, sig: pad(f(m), { hold: 2.6 }) }));
    [['F#6', 0.4], ['A6', 1.3], ['E6', 3.4], ['D6', 4.3]].forEach(([m, t]) =>
      notes.push({ at: O + t, gain: 0.7, sig: fmBell(f(m), { tau: 0.9, index: 1.8 }) }),
    );
    return masterLoop(mixLoop(6, notes), { verb: { mix: 0.28, room: 0.86, damp: 0.3 } });
  },

  /** Minimal soft tick-tock pulse. */
  latido() {
    const beat = 2.5 / 3;
    const notes = [];
    for (let k = 0; k < 3; k++) {
      const t = O + k * beat;
      notes.push({ at: t, gain: 1, sig: marimba(f('C6'), { tau: 0.09, len: 0.5, bright: 0.6 }) });
      notes.push({ at: t + 0.24, gain: 0.8, sig: marimba(f('G5'), { tau: 0.09, len: 0.5, bright: 0.6 }) });
      notes.push({ at: t, gain: 0.5, sig: sub(f('C3'), { tau: 0.07, len: 0.3 }) });
    }
    return masterLoop(mixLoop(2.5, notes), { verb: { mix: 0.14, room: 0.7 } });
  },
};

function chime() {
  const dry = mixOnce(0.9, [
    { at: O, gain: 0.8, sig: fmBell(f('G5'), { tau: 0.35, index: 1.6, len: 0.9 }) },
    { at: O + 0.1, gain: 1, sig: glass(f('D6'), { tau: 0.3, len: 0.8 }) },
  ]);
  return masterOnce(dry, { verb: { mix: 0.16, room: 0.7 } });
}

// ─── Render + analysis ──────────────────────────────────────────────────────

const db = (x) => (x > 0 ? 20 * Math.log10(x) : -Infinity);

function analyze(name, buf, bytes) {
  let peak = 0;
  let sum = 0;
  let maxStep = 0;
  for (let i = 0; i < buf.length; i++) {
    peak = Math.max(peak, Math.abs(buf[i]));
    sum += buf[i] * buf[i];
    if (i) maxStep = Math.max(maxStep, Math.abs(buf[i] - buf[i - 1]));
  }
  const rms = Math.sqrt(sum / buf.length);
  const seam = lastSeam;
  lastSeam = 0;
  const ok = Math.abs(buf[0]) < 1e-3 && Math.abs(buf[buf.length - 1]) < 1e-3 && bytes < 600 * 1024;
  console.log(
    `${name.padEnd(20)} ${(buf.length / SR).toFixed(2).padStart(5)} s  ${(bytes / 1024).toFixed(0).padStart(4)} KB  ` +
      `peak ${db(peak).toFixed(1).padStart(5)} dBFS  rms ${db(rms).toFixed(1).padStart(6)} dBFS  ` +
      `first ${buf[0].toFixed(5)}  last ${buf[buf.length - 1].toFixed(5)}  loopSeam ${seam.toFixed(4)}  ` +
      `maxStep ${maxStep.toFixed(3)}  ${ok ? 'OK' : 'CHECK'}`,
  );
  return ok;
}

mkdirSync(OUT_DIR, { recursive: true });
let allOk = true;
for (const [id, build] of Object.entries(TONES)) {
  const buf = build();
  const wav = toWav(buf);
  writeFileSync(join(OUT_DIR, `tone_${id}.wav`), wav);
  allOk = analyze(`tone_${id}.wav`, buf, wav.length) && allOk;
}
{
  const buf = chime();
  const wav = toWav(buf);
  writeFileSync(join(OUT_DIR, 'chime.wav'), wav);
  allOk = analyze('chime.wav', buf, wav.length) && allOk;
}
// Legacy name, still referenced by the "alarm" Android channel on installed builds.
copyFileSync(join(OUT_DIR, 'tone_amanecer.wav'), join(OUT_DIR, 'alarm.wav'));
console.log(`alarm.wav = copy of tone_amanecer.wav\n${allOk ? 'All files OK' : 'Some files need a look'} → ${OUT_DIR}`);
