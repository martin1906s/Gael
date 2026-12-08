#!/usr/bin/env node
/**
 * Synthesizes Avísame's alarm sounds as 16-bit PCM mono WAV (44.1 kHz).
 *
 *   node scripts/gen-sounds.mjs
 *
 * - assets/sounds/alarm.wav  ~2.5 s marimba-like two-tone pattern that loops
 *   seamlessly (notes are rendered into a circular buffer, so any tail that
 *   runs past the end wraps around to the start — no seam, no click).
 * - assets/sounds/chime.wav  ~0.8 s soft ascending two-note chime.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SAMPLE_RATE = 44100;
const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'sounds');

/** Note frequencies (Hz). */
const A5 = 880.0;
const Cs6 = 1108.73;
const E6 = 1318.51;
const G6 = 1567.98;
const C6 = 1046.5;

/**
 * Marimba-ish voice: a struck bar has a strong fundamental plus inharmonic
 * overtones (≈4× and ≈10×) that die out much faster than the fundamental.
 * A short raised-cosine attack avoids the click of an instantaneous onset.
 */
const MARIMBA = [
  { ratio: 1, amp: 1.0, tau: 0.32 },
  { ratio: 2.0, amp: 0.12, tau: 0.14 }, // a touch of bell brightness
  { ratio: 3.93, amp: 0.32, tau: 0.06 },
  { ratio: 9.8, amp: 0.06, tau: 0.018 },
];
const SOFT_BELL = [
  { ratio: 1, amp: 1.0, tau: 0.28 },
  { ratio: 2.0, amp: 0.18, tau: 0.12 },
  { ratio: 3.0, amp: 0.06, tau: 0.07 },
];

/** Sample of a single struck note `t` seconds after onset. */
function voice(partials, freq, t, attack = 0.004) {
  if (t < 0) return 0;
  const env = t < attack ? 0.5 - 0.5 * Math.cos((Math.PI * t) / attack) : 1;
  let s = 0;
  for (const p of partials) {
    s += p.amp * Math.exp(-t / p.tau) * Math.sin(2 * Math.PI * freq * p.ratio * t);
  }
  return env * s;
}

/**
 * Render a list of notes into a buffer.
 * @param circular when true, tails past the end wrap to the start (seamless loop).
 */
function render(durationSec, notes, partials, { circular = false, tailSec = 1.6 } = {}) {
  const n = Math.round(durationSec * SAMPLE_RATE);
  const buf = new Float64Array(n);
  for (const note of notes) {
    const start = Math.round(note.at * SAMPLE_RATE);
    const len = Math.round(tailSec * SAMPLE_RATE);
    for (let i = 0; i < len; i++) {
      let idx = start + i;
      if (idx >= n) {
        if (!circular) break;
        idx %= n;
      }
      buf[idx] += note.gain * voice(partials, note.freq, i / SAMPLE_RATE);
    }
  }
  return buf;
}

/** Normalize to a peak (dBFS-ish linear) so the sound is loud but never clips. */
function normalize(buf, peak) {
  let max = 0;
  for (const v of buf) max = Math.max(max, Math.abs(v));
  const k = max > 0 ? peak / max : 1;
  for (let i = 0; i < buf.length; i++) buf[i] *= k;
  return buf;
}

/** Fade the last `sec` seconds to silence (for one-shot sounds). */
function fadeOut(buf, sec) {
  const len = Math.min(buf.length, Math.round(sec * SAMPLE_RATE));
  for (let i = 0; i < len; i++) {
    const g = 0.5 + 0.5 * Math.cos((Math.PI * i) / len); // 1 → 0
    buf[buf.length - len + i] *= g;
  }
  return buf;
}

function toWav(buf) {
  const dataBytes = buf.length * 2;
  const out = Buffer.alloc(44 + dataBytes);
  out.write('RIFF', 0);
  out.writeUInt32LE(36 + dataBytes, 4);
  out.write('WAVE', 8);
  out.write('fmt ', 12);
  out.writeUInt32LE(16, 16); // PCM chunk size
  out.writeUInt16LE(1, 20); // PCM
  out.writeUInt16LE(1, 22); // mono
  out.writeUInt32LE(SAMPLE_RATE, 24);
  out.writeUInt32LE(SAMPLE_RATE * 2, 28); // byte rate
  out.writeUInt16LE(2, 32); // block align
  out.writeUInt16LE(16, 34); // bits per sample
  out.write('data', 36);
  out.writeUInt32LE(dataBytes, 40);
  for (let i = 0; i < buf.length; i++) {
    const v = Math.max(-1, Math.min(1, buf[i]));
    out.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  return out;
}

// ── Alarm: two bursts of a bright four-note "ding-dong" figure per loop ──────
const burst = (t0) => [
  { at: t0 + 0.0, freq: E6, gain: 1.0 },
  { at: t0 + 0.16, freq: A5, gain: 0.9 },
  { at: t0 + 0.32, freq: E6, gain: 1.0 },
  { at: t0 + 0.48, freq: Cs6, gain: 0.85 },
];
const alarm = normalize(
  render(2.5, [...burst(0), ...burst(1.25)], MARIMBA, { circular: true }),
  0.89,
);

// ── Chime: soft ascending pair, gentle and short ─────────────────────────────
const chime = fadeOut(
  normalize(
    render(
      0.8,
      [
        { at: 0.0, freq: C6, gain: 0.8 },
        { at: 0.12, freq: G6, gain: 1.0 },
      ],
      SOFT_BELL,
    ),
    0.6,
  ),
  0.12,
);

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(join(OUT_DIR, 'alarm.wav'), toWav(alarm));
writeFileSync(join(OUT_DIR, 'chime.wav'), toWav(chime));
console.log(`Wrote alarm.wav (${(alarm.length / SAMPLE_RATE).toFixed(2)} s) and chime.wav (${(chime.length / SAMPLE_RATE).toFixed(2)} s) to ${OUT_DIR}`);
