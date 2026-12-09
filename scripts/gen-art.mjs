#!/usr/bin/env node
/**
 * Gael — brand artwork generator ("silent precision").
 *
 * Hand-authored SVG (obsidian-titanium surfaces, sapphire optical glow,
 * soft studio shadows) rasterized to PNG with sharp. No text, no outlines, no emoji.
 *
 *   node scripts/gen-art.mjs                # everything
 *   node scripts/gen-art.mjs icon empty     # only targets whose name contains a filter
 *   node scripts/gen-art.mjs --svg          # also dump the .svg sources next to the PNGs
 *
 * Outputs (assets/images):
 *   icon.png (1024), android-icon-foreground/background/monochrome.png (1024),
 *   splash-icon.png (400), favicon.png (48),
 *   illustrations/onboarding-{1,2,3}[-dark].png (1200x1000),
 *   illustrations/empty[-dark].png (900x720)
 */
import { Buffer } from 'node:buffer';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets', 'images');
const ILL = join(OUT, 'illustrations');

const args = process.argv.slice(2);
const DUMP_SVG = args.includes('--svg');
const filters = args.filter((a) => !a.startsWith('--'));

/* ------------------------------------------------------------------ */
/* Palette                                                             */
/* ------------------------------------------------------------------ */

const THEMES = {
  light: {
    accent: '#1E4FD8',
    accentHi: '#4E80FF',
    accentLo: '#1538A3',
    accentDeep: '#0E2673',
    ground: '#EEEEF2',
    groundEdge: '#E3E4EA',
    slabLeft: '#D6D8E0',
    slabRight: '#C6C9D4',
    road: '#FFFFFF',
    roadMinor: '#F7F7FA',
    blockTop: '#FCFCFE',
    blockLeft: '#E6E7ED',
    blockRight: '#D6D8E1',
    park: '#DCE8E0',
    parkDeep: '#CBE0D3',
    water: '#D3DFEE',
    waterDeep: '#C2D2E6',
    shadow: '#090F24',
    shadowOpacity: 0.14,
    phone: ['#2A2C33', '#0D0E12'],
    phoneRim: '#464952',
    card: '#FFFFFF',
    cardOpacity: 0.95,
    textStrong: '#09090D',
    textSoft: '#C2C4CE',
    wallpaper: ['#C5D3F5', '#E2E9FA', '#F7F9FE'],
    ring: 0.14,
  },
  dark: {
    accent: '#4E80FF',
    accentHi: '#7DA2FF',
    accentLo: '#2252D1',
    accentDeep: '#15348F',
    ground: '#16171C',
    groundEdge: '#1E2027',
    slabLeft: '#111216',
    slabRight: '#0B0C0F',
    road: '#262830',
    roadMinor: '#1E2027',
    blockTop: '#22242C',
    blockLeft: '#191B21',
    blockRight: '#131419',
    park: '#15261F',
    parkDeep: '#111F19',
    water: '#121E36',
    waterDeep: '#0E182C',
    shadow: '#000000',
    shadowOpacity: 0.58,
    phone: ['#343740', '#121318'],
    phoneRim: '#525660',
    card: '#1C1E24',
    cardOpacity: 0.96,
    textStrong: '#F5F5F7',
    textSoft: '#4E515C',
    wallpaper: ['#162D70', '#0F1C45', '#080D1F'],
    ring: 0.2,
  },
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const f = (n) => Math.round(n * 100) / 100;
const pts = (arr) => arr.map(([x, y]) => `${f(x)},${f(y)}`).join(' ');

const svgDoc = (w, h, body, defs = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
  `<defs>${defs}</defs>${body}</svg>`;

const blur = (id, sd) =>
  `<filter id="${id}" filterUnits="userSpaceOnUse" x="-600" y="-600" width="2400" height="2400"><feGaussianBlur stdDeviation="${sd}"/></filter>`;

const lin = (id, stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1) =>
  `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">` +
  stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('') +
  `</linearGradient>`;

const rad = (id, stops, cx = 0.5, cy = 0.5, r = 0.5, extra = '') =>
  `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}" ${extra}>` +
  stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('') +
  `</radialGradient>`;

/**
 * Location pin outline: a circle head (cx, cy, R) flowing into a tip at
 * (cx, tipY) with gently concave flanks.
 */
function pinPath(cx, cy, R, tipY) {
  const d = tipY - cy;
  const a = Math.acos(R / d);
  const tx = R * Math.sin(a);
  const ty = R * Math.cos(a);
  const L = [cx - tx, cy + ty];
  const Rr = [cx + tx, cy + ty];
  const len = tipY - L[1];
  const dir = [(cx - L[0]) / len, 1]; // along the straight tangent, per unit of y
  const c1L = [L[0] + dir[0] * len * 0.42, L[1] + len * 0.42];
  const c2L = [cx - R * 0.16, tipY - len * 0.3];
  const c1R = [cx + R * 0.16, tipY - len * 0.3];
  const c2R = [Rr[0] - dir[0] * len * 0.42, Rr[1] - 0 + len * 0.42];
  return (
    `M${f(L[0])},${f(L[1])} ` +
    `C${f(c1L[0])},${f(c1L[1])} ${f(c2L[0])},${f(c2L[1])} ${f(cx)},${f(tipY)} ` +
    `C${f(c1R[0])},${f(c1R[1])} ${f(c2R[0])},${f(c2R[1])} ${f(Rr[0])},${f(Rr[1])} ` +
    `A${f(R)},${f(R)} 0 1 0 ${f(L[0])},${f(L[1])} Z`
  );
}

/** A glossy accent pin (gradient body, white core, specular glint). */
function glossyPin(id, t, cx, cy, R, tipY, { core = 0.38, glint = true, sheen = true, coreColor = '#FFFFFF' } = {}) {
  const defs =
    lin(`${id}-body`, [
      [0, t.accentHi],
      [0.55, t.accent],
      [1, t.accentLo],
    ], 0.2, 0, 0.8, 1) +
    rad(`${id}-core`, [
      [0, coreColor],
      [0.8, coreColor],
      [1, coreColor === '#FFFFFF' ? '#E4ECFF' : coreColor],
    ], 0.4, 0.35, 0.65) +
    lin(`${id}-sheen`, [
      [0, '#FFFFFF', 0.45],
      [1, '#FFFFFF', 0],
    ]) +
    blur(`${id}-gl`, R * 0.08);
  const body =
    `<path d="${pinPath(cx, cy, R, tipY)}" fill="url(#${id}-body)"/>` +
    // upper sheen inside the head
    (sheen ? `<ellipse cx="${f(cx - R * 0.18)}" cy="${f(cy - R * 0.42)}" rx="${f(R * 0.62)}" ry="${f(R * 0.4)}" fill="url(#${id}-sheen)" opacity="0.35"/>` : '') +
    // inner core
    `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(R * core)}" fill="url(#${id}-core)"/>` +
    (glint
      ? `<ellipse cx="${f(cx - R * 0.42)}" cy="${f(cy - R * 0.5)}" rx="${f(R * 0.16)}" ry="${f(R * 0.1)}" fill="#FFFFFF" opacity="0.7" transform="rotate(-35 ${f(cx - R * 0.42)} ${f(cy - R * 0.5)})" filter="url(#${id}-gl)"/>`
      : '');
  return { defs, body };
}

/* ------------------------------------------------------------------ */
/* App icon — Gael Isotipo ("El Compás de Horizonte")                  */
/* ------------------------------------------------------------------ */

function eclipseRingPath(cx, cy, s) {
  const r1 = 360 * s;
  const r2 = 297 * s;
  const c2x = cx + 35 * s;
  const c2y = cy - 35 * s;
  return (
    `M${f(cx)},${f(cy - r1)} A${f(r1)},${f(r1)} 0 1 0 ${f(cx)},${f(cy + r1)} A${f(r1)},${f(r1)} 0 1 0 ${f(cx)},${f(cy - r1)} Z ` +
    `M${f(c2x)},${f(c2y - r2)} A${f(r2)},${f(r2)} 0 1 1 ${f(c2x)},${f(c2y + r2)} A${f(r2)},${f(r2)} 0 1 1 ${f(c2x)},${f(c2y - r2)} Z`
  );
}

const DART = {
  tip: [202, -202],
  wingL: [-200, -45],
  notch: [-44, 44],
  wingR: [45, 200],
};
const dp = (cx, cy, s, [x, y]) => `${f(cx + x * s)},${f(cy + y * s)}`;

/** Full dart silhouette (both facets) as one path — no seam between facets. */
function dartPath(cx, cy, s) {
  return `M${dp(cx, cy, s, DART.tip)} L${dp(cx, cy, s, DART.wingL)} L${dp(cx, cy, s, DART.notch)} L${dp(cx, cy, s, DART.wingR)} Z`;
}

function dartLeftPath(cx, cy, s) {
  return `M${dp(cx, cy, s, DART.tip)} L${dp(cx, cy, s, DART.wingL)} L${dp(cx, cy, s, DART.notch)} Z`;
}

function dartRightPath(cx, cy, s) {
  return `M${dp(cx, cy, s, DART.tip)} L${dp(cx, cy, s, DART.notch)} L${dp(cx, cy, s, DART.wingR)} Z`;
}

/**
 * The Gael Horizon-Compass mark drawn for a 1024 canvas.
 *
 * The dart is painted as one silhouette (light facet) with the sapphire facet
 * laid over it, so the shared ridge never anti-aliases against the background
 * (no hairline seam). `ox/oy` nudge the whole mark for optical centering: the
 * eclipse ring is heaviest at south-west, so the geometric center reads low-left.
 */
function iconMark({ scale = 1, cx = 512, cy = 512, shadowOpacity = 0.48, optical = true, depth = true } = {}) {
  const s = scale;
  if (optical) {
    cx += 7 * s;
    cy -= 9 * s;
  }
  const hole = { x: cx + 35 * s, y: cy - 35 * s, r: 297 * s };
  const defs =
    lin('eRing', [
      [0, '#FFFFFF'],
      [0.5, '#EEF3FF'],
      [1, '#7EA6FF'],
    ], 0.12, 0.88, 0.88, 0.12) +
    // soft cool falloff on the ring's lower-right flank (light comes from top-left)
    lin('eRingShade', [
      [0, '#FFFFFF', 0],
      [0.62, '#FFFFFF', 0],
      [1, '#2D5BD6', 0.22],
    ], 0.2, 0.15, 0.85, 0.95) +
    lin('dLeft', [
      [0, '#FFFFFF'],
      [1, '#E4EBFF'],
    ], 0, 0, 1, 1) +
    lin('dRight', [
      [0, '#8FB3FF'],
      [0.42, '#4A7DFF'],
      [1, '#1D4BD0'],
    ], 0.15, 0.15, 0.9, 0.9) +
    rad('coreGlow', [
      [0, '#4E80FF', 0.42],
      [0.5, '#1E4FD8', 0.15],
      [1, '#1E4FD8', 0],
    ]) +
    `<clipPath id="holeClip"><circle cx="${f(hole.x)}" cy="${f(hole.y)}" r="${f(hole.r)}"/></clipPath>` +
    `<clipPath id="ringClip"><path d="${eclipseRingPath(cx, cy, s)}" clip-rule="evenodd"/></clipPath>` +
    blur('markShadow', 22 * s) +
    blur('dartShadow', 16 * s) +
    blur('innerGlow', 16 * s);

  const ring = eclipseRingPath(cx, cy, s);
  const ringSh = eclipseRingPath(cx + 6 * s, cy + 20 * s, s);
  const dart = dartPath(cx, cy, s);
  const dR = dartRightPath(cx, cy, s);
  const dartSh = dartPath(cx + 8 * s, cy + 24 * s, s);

  const rings = [
    { r: 214, o: 0.2, w: 6 },
    { r: 142, o: 0.12, w: 4 },
  ]
    .map(
      (r) =>
        `<circle cx="${f(cx + 18 * s)}" cy="${f(cy - 18 * s)}" r="${f(r * s)}" fill="none" stroke="#85ABFF" stroke-opacity="${r.o}" stroke-width="${f(r.w * s)}"/>`,
    )
    .join('');

  const body =
    `<circle cx="${f(cx + 24 * s)}" cy="${f(cy - 24 * s)}" r="${f(260 * s)}" fill="url(#coreGlow)"/>` +
    rings +
    // inner glow: light bleeding off the ring's inner edge into the cavity
    (depth
      ? `<g clip-path="url(#holeClip)"><circle cx="${f(hole.x)}" cy="${f(hole.y)}" r="${f(hole.r)}" fill="none" stroke="#7FA6FF" stroke-opacity="0.26" stroke-width="${f(30 * s)}" filter="url(#innerGlow)"/></g>`
      : '') +
    `<path d="${ringSh}" fill="#020510" fill-rule="evenodd" opacity="${shadowOpacity}" filter="url(#markShadow)"/>` +
    `<path d="${ring}" fill="url(#eRing)" fill-rule="evenodd"/>` +
    (depth
      ? `<g clip-path="url(#ringClip)">` +
        `<rect x="${f(cx - 380 * s)}" y="${f(cy - 380 * s)}" width="${f(760 * s)}" height="${f(760 * s)}" fill="url(#eRingShade)"/>` +
        `</g>`
      : '') +
    // soft cast shadow of the dart onto the cavity floor
    `<path d="${dartSh}" fill="#01030B" opacity="${f(shadowOpacity * 1.1)}" filter="url(#dartShadow)"/>` +
    `<path d="${dart}" fill="url(#dLeft)"/>` +
    `<path d="${dR}" fill="url(#dRight)"/>`;

  return { defs, body };
}

function iconBackground(size = 1024) {
  const defs =
    lin('bg', [
      [0, '#16213B'],
      [0.52, '#0A0F1D'],
      [1, '#04060C'],
    ], 0.15, 0, 0.85, 1) +
    rad('bgGlow', [
      [0, '#3668F5', 0.46],
      [0.55, '#1E4FD8', 0.12],
      [1, '#1E4FD8', 0],
    ], 0.76, 0.22, 0.76) +
    rad('bgRim', [
      [0, '#6A97FF', 0.22],
      [1, '#6A97FF', 0],
    ], 0.18, 0.14, 0.55) +
    rad('bgVignette', [
      [0.6, '#020308', 0],
      [1, '#020308', 0.5],
    ], 0.5, 0.5, 0.76) +
    lin('glass', [
      [0, '#FFFFFF', 0.09],
      [1, '#FFFFFF', 0],
    ]);
  const body =
    `<rect width="${size}" height="${size}" fill="url(#bg)"/>` +
    `<rect width="${size}" height="${size}" fill="url(#bgGlow)"/>` +
    `<rect width="${size}" height="${size}" fill="url(#bgRim)"/>` +
    `<rect width="${size}" height="${size}" fill="url(#bgVignette)"/>`;
  const glass = `<rect width="${size}" height="${size * 0.46}" fill="url(#glass)"/>`;
  return { defs, body, glass };
}

function appIcon() {
  const bg = iconBackground();
  const mark = iconMark({ scale: 0.95 });
  return svgDoc(1024, 1024, bg.body + mark.body + bg.glass, bg.defs + mark.defs);
}

function androidForeground() {
  // Safe zone = central 66% (≈676px). Scale 0.68 leaves launcher-mask breathing room.
  const mark = iconMark({ scale: 0.68, cy: 512 });
  return svgDoc(1024, 1024, mark.body, mark.defs);
}

function androidBackground() {
  const bg = iconBackground();
  return svgDoc(1024, 1024, bg.body + bg.glass, bg.defs);
}

function androidMonochrome() {
  const s = 0.68;
  const cx = 512;
  const cy = 512;
  const ox = cx + 7 * s;
  const oy = cy - 9 * s;
  const body =
    `<path d="${eclipseRingPath(ox, oy, s)}" fill="#FFFFFF" fill-rule="evenodd"/>` +
    // light facet carries a hairline stroke so the ridge never opens a gap
    `<path d="${dartLeftPath(ox, oy, s)}" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="2" stroke-linejoin="round"/>` +
    `<path d="${dartRightPath(ox, oy, s)}" fill="#FFFFFF" opacity="0.62"/>`;
  return svgDoc(1024, 1024, body);
}

/*
 * Launch mark geometry — MUST stay identical to the 100-unit paths in
 * src/components/ui/brand-mark.tsx (LAUNCH_* / ECLIPSE_RING / DART_*), because
 * the animated intro (src/components/launch/launch-intro.tsx) redraws this exact
 * image on top of the native splash and must not shift by a pixel.
 */
const MARK100 = {
  ring:
    'M 50 11 A 39 39 0 1 0 50 89 A 39 39 0 1 0 50 11 Z ' +
    'M 53.8 14 A 32.2 32.2 0 1 1 53.8 78.4 A 32.2 32.2 0 1 1 53.8 14 Z',
  dart: 'M 71.5 28.5 L 28.5 45.2 L 45.2 54.8 L 54.8 71.5 Z',
  dartRight: 'M 71.5 28.5 L 45.2 54.8 L 54.8 71.5 Z',
};

/**
 * Native splash image: the bare mark (no squircle) on a transparent canvas,
 * shown centered on the deep navy splash background (#0B101D). The animated
 * intro takes over from this exact frame.
 */
function splashIcon() {
  const defs =
    lin('spRing', [
      [0, '#FFFFFF'],
      [0.65, '#DCE6FF'],
      [1, '#7CA4FF'],
    ], 0.15, 0.85, 0.85, 0.15) +
    lin('spDart', [
      [0, '#FFFFFF'],
      [1, '#E4EBFF'],
    ], 0, 0, 1, 1) +
    lin('spWing', [
      [0, '#8FB3FF'],
      [1, '#2759E3'],
    ], 0.2, 0.2, 0.9, 0.9);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 100 100"><defs>${defs}</defs>` +
    `<path d="${MARK100.ring}" fill="url(#spRing)" fill-rule="evenodd"/>` +
    `<path d="${MARK100.dart}" fill="url(#spDart)"/>` +
    `<path d="${MARK100.dartRight}" fill="url(#spWing)"/>` +
    `</svg>`
  );
}

/* ------------------------------------------------------------------ */
/* Illustration 1 — isometric map plane with a glowing pin              */
/* ------------------------------------------------------------------ */

function onboarding1(t) {
  const W = 1200;
  const H = 1000;
  const S = 600; // plane size in map units
  const k = 0.95; // map unit -> px
  const ox = 600;
  const oy = 205;
  const P = (x, y, z = 0) => [ox + (x - y) * 0.866 * k, oy + (x + y) * 0.5 * k - z * k];
  const quad = (x, y, w, d, z = 0) => [P(x, y, z), P(x + w, y, z), P(x + w, y + d, z), P(x, y + d, z)];
  const T = 26; // slab thickness
  const out = [];

  // ---- defs
  let defs =
    blur('slabShadow', 34) +
    blur('bShadow', 5) +
    blur('glow', 26) +
    blur('pinShadow', 9) +
    lin('slabL', [
      [0, t.slabLeft],
      [1, t.slabRight],
    ], 0, 0, 1, 0) +
    lin('slabR', [
      [0, t.slabRight],
      [1, t.slabLeft],
    ], 0, 0, 1, 0) +
    lin('groundG', [
      [0, t.ground],
      [1, t.groundEdge],
    ], 0, 0, 0, 1) +
    rad('zoneGlow', [
      [0, t.accent, 0.3],
      [0.55, t.accent, 0.12],
      [1, t.accent, 0],
    ]);

  // ---- floor shadow under the slab
  out.push(
    `<polygon points="${pts([P(20, 40, -T - 30), P(S + 30, 40, -T - 30), P(S + 30, S + 40, -T - 30), P(20, S + 40, -T - 30)])}" fill="${t.shadow}" opacity="${t.shadowOpacity + 0.04}" filter="url(#slabShadow)"/>`,
  );
  // ---- slab sides
  out.push(`<polygon points="${pts([P(0, S), P(S, S), P(S, S, -T), P(0, S, -T)])}" fill="url(#slabL)"/>`);
  out.push(`<polygon points="${pts([P(S, 0), P(S, S), P(S, S, -T), P(S, 0, -T)])}" fill="url(#slabR)"/>`);
  // ---- ground
  out.push(`<polygon points="${pts(quad(0, 0, S, S))}" fill="url(#groundG)"/>`);

  // ---- water (corner) and park
  const waterPath = (() => {
    const p = [
      [462, 0], [600, 0], [600, 138], [568, 132], [534, 112], [510, 80], [486, 44], [466, 18],
    ].map(([x, y]) => P(x, y));
    return `M${pts([p[0]])} L${pts(p.slice(1))} Z`;
  })();
  out.push(`<path d="${waterPath}" fill="${t.water}"/>`);
  out.push(`<polygon points="${pts(quad(12, 472, 116, 116))}" fill="${t.park}"/>`);

  // ---- streets (a calm grid around an open central plaza)
  const MAJ = 22;
  for (const y of [150, 450]) out.push(`<polygon points="${pts(quad(0, y - MAJ / 2, S, MAJ))}" fill="${t.road}"/>`);
  for (const x of [150, 450]) out.push(`<polygon points="${pts(quad(x - MAJ / 2, 0, MAJ, S))}" fill="${t.road}"/>`);
  out.push(`<polygon points="${pts(quad(176, 176, 248, 248))}" fill="${t.roadMinor}" opacity="0.7"/>`);

  // ---- zone (radius) on the ground, centered on the plaza
  const zc = P(300, 300);
  const zr = 112;
  const zrx = zr * k * 1.2247;
  const zry = zr * k * 0.7071;
  out.push(`<ellipse cx="${f(zc[0])}" cy="${f(zc[1])}" rx="${f(zrx * 1.4)}" ry="${f(zry * 1.4)}" fill="url(#zoneGlow)"/>`);
  out.push(
    `<ellipse cx="${f(zc[0])}" cy="${f(zc[1])}" rx="${f(zrx)}" ry="${f(zry)}" fill="${t.accent}" fill-opacity="0.12" stroke="${t.accent}" stroke-opacity="0.8" stroke-width="3"/>`,
  );

  // ---- buildings (x, y, w, d, h) — low, restrained massing around the plaza
  const boxes = [
    [14, 14, 110, 50, 26], [14, 76, 110, 50, 40],
    [176, 14, 118, 112, 30], [308, 14, 116, 56, 52], [308, 82, 116, 44, 18],
    [14, 176, 110, 118, 34], [14, 308, 110, 118, 22],
    [476, 176, 110, 80, 46], [476, 270, 110, 156, 26],
    [176, 476, 120, 110, 16], [310, 476, 114, 110, 22],
    [476, 476, 110, 110, 30],
  ].sort((a, b) => a[0] + a[1] + a[2] + a[3] - (b[0] + b[1] + b[2] + b[3]));

  out.push(
    `<g filter="url(#bShadow)" opacity="${t === THEMES.dark ? 0.5 : 0.12}">` +
      boxes.map(([x, y, w, d, h]) => `<polygon points="${pts(quad(x + 4, y + 6 + h * 0.12, w, d))}" fill="${t.shadow}"/>`).join('') +
      `</g>`,
  );
  for (const [x, y, w, d, h] of boxes) {
    out.push(`<polygon points="${pts([P(x, y + d), P(x + w, y + d), P(x + w, y + d, h), P(x, y + d, h)])}" fill="${t.blockLeft}"/>`);
    out.push(`<polygon points="${pts([P(x + w, y), P(x + w, y + d), P(x + w, y + d, h), P(x + w, y, h)])}" fill="${t.blockRight}"/>`);
    out.push(`<polygon points="${pts(quad(x, y, w, d, h))}" fill="${t.blockTop}"/>`);
  }

  // ---- a few trees in the park
  defs += rad('tree', [
    [0, t === THEMES.dark ? '#3C7A60' : '#B5DEC8'],
    [1, t === THEMES.dark ? '#24503D' : '#86C3A4'],
  ], 0.35, 0.3, 0.8);
  for (const [x, y] of [[44, 506], [96, 512], [60, 556], [104, 562]]) {
    const [sx, sy] = P(x, y);
    out.push(`<ellipse cx="${f(sx + 3)}" cy="${f(sy + 2)}" rx="12" ry="5" fill="${t.shadow}" opacity="0.12"/>`);
    out.push(`<circle cx="${f(sx)}" cy="${f(sy - 9)}" r="12" fill="url(#tree)"/>`);
  }

  // ---- the pin
  const [px, py] = zc;
  const R = 70;
  const tipY = py;
  const headY = py - 200;
  out.push(`<ellipse cx="${f(px)}" cy="${f(py)}" rx="80" ry="30" fill="${t.accent}" opacity="0.4" filter="url(#glow)"/>`);
  out.push(`<ellipse cx="${f(px + 6)}" cy="${f(py + 2)}" rx="30" ry="10" fill="${t.shadow}" opacity="0.35" filter="url(#pinShadow)"/>`);
  const pin = glossyPin('p1', t, px, headY, R, tipY);
  defs += pin.defs;
  out.push(pin.body);

  return svgDoc(W, H, out.join(''), defs);
}

/* ------------------------------------------------------------------ */
/* Illustration 2 — lock screen notification + ringing bell             */
/* ------------------------------------------------------------------ */

function miniIcon(id, x, y, size) {
  // tiny Gael brand tile (obsidian-sapphire squircle + Horizon-Compass emblem)
  const s = size / 1024;
  const defs =
    lin(`${id}-bg`, [
      [0, '#182440'],
      [1, '#060912'],
    ], 0.15, 0, 0.85, 1);
  const body =
    `<g transform="translate(${f(x)} ${f(y)}) scale(${f(s * 1000) / 1000})">` +
    `<rect width="1024" height="1024" rx="236" fill="url(#${id}-bg)"/>` +
    `<path d="${eclipseRingPath(512, 512, 0.95)}" fill="#FFFFFF" fill-rule="evenodd"/>` +
    `<path d="${dartPath(512, 512, 0.95)}" fill="#FFFFFF"/>` +
    `<path d="${dartRightPath(512, 512, 0.95)}" fill="#4E80FF"/>` +
    `</g>`;
  return { defs, body };
}

function onboarding2(t) {
  const W = 1200;
  const H = 1000;
  const dark = t === THEMES.dark;
  const out = [];
  let defs =
    blur('phShadow', 40) +
    blur('cardShadow', 22) +
    blur('bokeh', 40) +
    blur('bellShadow', 18) +
    lin('phFrame', [
      [0, t.phone[0]],
      [1, t.phone[1]],
    ], 0, 0, 1, 1) +
    lin('wall', [
      [0, t.wallpaper[0]],
      [0.55, t.wallpaper[1]],
      [1, t.wallpaper[2]],
    ]) +
    lin('bellBg', [
      [0, t.accentHi],
      [1, t.accentLo],
    ], 0.2, 0, 0.8, 1) +
    lin('bellSheen', [
      [0, '#FFFFFF', 0.35],
      [1, '#FFFFFF', 0],
    ]) +
    lin('bellWhite', [
      [0, '#FFFFFF'],
      [1, '#E2EAFF'],
    ]) +
    lin('phoneGlass', [
      [0, '#FFFFFF', dark ? 0.06 : 0.16],
      [0.5, '#FFFFFF', 0],
    ], 0, 0, 1, 0.6);

  // phone geometry
  const pw = 380;
  const ph = 760;
  const pcx = 560;
  const pcy = 520;
  const px = pcx - pw / 2;
  const py = pcy - ph / 2;
  const rot = -7;

  // ground shadow
  out.push(`<ellipse cx="${pcx + 30}" cy="${pcy + ph / 2 + 18}" rx="230" ry="26" fill="${t.shadow}" opacity="${t.shadowOpacity + 0.06}" filter="url(#phShadow)"/>`);

  out.push(`<g transform="rotate(${rot} ${pcx} ${pcy})">`);
  // drop shadow
  out.push(`<rect x="${px + 26}" y="${py + 40}" width="${pw}" height="${ph}" rx="66" fill="${t.shadow}" opacity="${t.shadowOpacity + 0.04}" filter="url(#phShadow)"/>`);
  // frame
  out.push(`<rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="66" fill="url(#phFrame)"/>`);
  out.push(`<rect x="${px + 1.5}" y="${py + 1.5}" width="${pw - 3}" height="${ph - 3}" rx="64.5" fill="none" stroke="${t.phoneRim}" stroke-width="3"/>`);
  // screen
  const sx = px + 14;
  const sy = py + 14;
  const sw = pw - 28;
  const sh = ph - 28;
  defs += `<clipPath id="screen"><rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" rx="53"/></clipPath>`;
  out.push(`<g clip-path="url(#screen)">`);
  out.push(`<rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" fill="url(#wall)"/>`);
  // soft bokeh
  out.push(`<circle cx="${sx + 70}" cy="${sy + 200}" r="140" fill="${t.accent}" opacity="${dark ? 0.55 : 0.35}" filter="url(#bokeh)"/>`);
  out.push(`<circle cx="${sx + sw - 40}" cy="${sy + 520}" r="160" fill="${dark ? '#7B5CFA' : '#9FC0FF'}" opacity="${dark ? 0.35 : 0.5}" filter="url(#bokeh)"/>`);
  const tcx = sx + sw / 2;
  // background notification (stacked)
  out.push(`<rect x="${sx + 30}" y="${sy + 448}" width="${sw - 60}" height="64" rx="22" fill="#FFFFFF" opacity="${dark ? 0.12 : 0.45}"/>`);
  // home indicator
  out.push(`<rect x="${tcx - 64}" y="${sy + sh - 22}" width="128" height="8" rx="4" fill="${dark ? '#FFFFFF' : '#1C1D24'}" opacity="0.5"/>`);
  out.push(`</g>`);
  // dynamic island
  out.push(`<rect x="${tcx - 58}" y="${sy + 20}" width="116" height="34" rx="17" fill="#07070A"/>`);
  // glass reflection
  out.push(`<rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="66" fill="url(#phoneGlass)"/>`);
  out.push(`</g>`);

  // ---- foreground notification card (pops out of the screen)
  const cw = 480;
  const ch = 132;
  const cx = 536;
  const cy = 590;
  const cardX = cx - cw / 2;
  const cardY = cy - ch / 2;
  out.push(`<g transform="rotate(${rot + 2} ${cx} ${cy})">`);
  out.push(`<rect x="${cardX + 8}" y="${cardY + 26}" width="${cw}" height="${ch}" rx="34" fill="${t.shadow}" opacity="${t.shadowOpacity + 0.08}" filter="url(#cardShadow)"/>`);
  out.push(`<rect x="${cardX}" y="${cardY}" width="${cw}" height="${ch}" rx="34" fill="${t.card}" opacity="${t.cardOpacity}"/>`);
  if (dark) out.push(`<rect x="${cardX + 0.75}" y="${cardY + 0.75}" width="${cw - 1.5}" height="${ch - 1.5}" rx="33.5" fill="none" stroke="#FFFFFF" stroke-opacity="0.08" stroke-width="1.5"/>`);
  const mi = miniIcon('mi', cardX + 26, cardY + 30, 72);
  defs += mi.defs;
  out.push(mi.body);
  out.push(`<rect x="${cardX + 120}" y="${cardY + 38}" width="170" height="18" rx="9" fill="${t.textStrong}"/>`);
  out.push(`<rect x="${cardX + cw - 82}" y="${cardY + 40}" width="52" height="13" rx="6.5" fill="${t.textSoft}"/>`);
  out.push(`<rect x="${cardX + 120}" y="${cardY + 72}" width="290" height="14" rx="7" fill="${t.textSoft}"/>`);
  out.push(`<rect x="${cardX + 120}" y="${cardY + 96}" width="200" height="14" rx="7" fill="${t.textSoft}" opacity="0.7"/>`);
  out.push(`</g>`);

  // ---- bell badge with sound waves (waves radiate away from the phone)
  const bx = 820;
  const by = 250;
  const br = 92;
  for (const a of [
    { r: 134, o: 0.5, w: 10 },
    { r: 180, o: 0.28, w: 9 },
    { r: 226, o: 0.13, w: 8 },
  ]) {
    const a0 = (-52 * Math.PI) / 180;
    const a1 = (40 * Math.PI) / 180;
    out.push(
      `<path d="M${f(bx + a.r * Math.cos(a0))},${f(by + a.r * Math.sin(a0))} A${a.r},${a.r} 0 0 1 ${f(bx + a.r * Math.cos(a1))},${f(by + a.r * Math.sin(a1))}" fill="none" stroke="${t.accent}" stroke-opacity="${a.o}" stroke-width="${a.w}" stroke-linecap="round"/>`,
    );
  }
  out.push(`<circle cx="${bx + 10}" cy="${by + 26}" r="${br}" fill="${dark ? '#000000' : '#0B2A8A'}" opacity="${dark ? 0.6 : 0.28}" filter="url(#bellShadow)"/>`);
  out.push(`<circle cx="${bx}" cy="${by}" r="${br}" fill="url(#bellBg)"/>`);
  out.push(`<ellipse cx="${bx - 10}" cy="${by - 46}" rx="${br * 0.62}" ry="${br * 0.36}" fill="url(#bellSheen)"/>`);
  // Lucide "bell" geometry (24-unit grid), filled
  const bs = 5;
  out.push(
    `<g transform="rotate(12 ${bx} ${by}) translate(${f(bx - 12 * bs)} ${f(by - 11.6 * bs)}) scale(${bs})" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round">` +
      `<path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>` +
      `<path d="M10.1 19.6a2.1 2.1 0 0 0 3.8 0Z" stroke-width="1"/>` +
      `</g>`,
  );

  return svgDoc(W, H, out.join(''), defs);
}

/* ------------------------------------------------------------------ */
/* Illustration 3 — privacy shield with location arrow                 */
/* ------------------------------------------------------------------ */

function shieldPath(cx, cy, s) {
  const p = (x, y) => `${f(cx + x * s)},${f(cy + y * s)}`;
  return (
    `M${p(0, -200)} C${p(56, -168)} ${p(118, -152)} ${p(168, -150)} C${p(180, -150)} ${p(188, -142)} ${p(188, -130)} ` +
    `L${p(188, -24)} C${p(188, 92)} ${p(108, 168)} ${p(0, 212)} ` +
    `C${p(-108, 168)} ${p(-188, 92)} ${p(-188, -24)} L${p(-188, -130)} C${p(-188, -142)} ${p(-180, -150)} ${p(-168, -150)} ` +
    `C${p(-118, -152)} ${p(-56, -168)} ${p(0, -200)} Z`
  );
}

function onboarding3(t) {
  const W = 1200;
  const H = 1000;
  const dark = t === THEMES.dark;
  const cx = 600;
  const cy = 470;
  const out = [];
  let defs =
    blur('shShadow', 36) +
    blur('arrowShadow', 10) +
    blur('rim', 3) +
    rad('aura', [
      [0, t.accent, dark ? 0.32 : 0.2],
      [0.5, t.accent, dark ? 0.1 : 0.07],
      [1, t.accent, 0],
    ]) +
    lin('shFront', [
      [0, t.accentHi],
      [0.5, t.accent],
      [1, t.accentLo],
    ], 0.25, 0, 0.75, 1) +
    lin('shBack', [
      [0, t.accentLo],
      [1, t.accentDeep],
    ]) +
    lin('shGlass', [
      [0, '#FFFFFF', 0.26],
      [0.45, '#FFFFFF', 0.06],
      [1, '#FFFFFF', 0],
    ], 0, 0, 1, 0.8) +
    lin('arrowW', [
      [0, '#FFFFFF'],
      [1, '#E0E9FF'],
    ], 0, 0, 1, 1) +
    rad('orb', [
      [0, t.accentHi],
      [1, t.accent],
    ], 0.35, 0.3, 0.8) +
    `<clipPath id="shClip"><path d="${shieldPath(cx, cy, 1)}"/></clipPath>`;

  // aura + rings
  out.push(`<circle cx="${cx}" cy="${cy}" r="440" fill="url(#aura)"/>`);
  for (const [r, o] of [
    [250, t.ring],
    [335, t.ring * 0.65],
    [420, t.ring * 0.35],
  ]) {
    out.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${t.accent}" stroke-opacity="${f(o)}" stroke-width="2.5"/>`);
  }
  // small orbiting orbs on the rings
  const orb = (r, deg, size, o) => {
    const a = (deg * Math.PI) / 180;
    return `<circle cx="${f(cx + r * Math.cos(a))}" cy="${f(cy + r * Math.sin(a))}" r="${size}" fill="url(#orb)" opacity="${o}"/>`;
  };
  out.push(orb(335, -142, 14, 0.9), orb(250, 28, 9, 0.75), orb(420, 62, 7, 0.5));

  // shield: ground shadow, thickness layer, face
  out.push(`<ellipse cx="${cx + 20}" cy="${cy + 250}" rx="170" ry="24" fill="${t.shadow}" opacity="${t.shadowOpacity + 0.06}" filter="url(#shShadow)"/>`);
  out.push(`<path d="${shieldPath(cx + 22, cy + 42, 1)}" fill="${dark ? '#000000' : '#0B2A8A'}" opacity="${dark ? 0.55 : 0.28}" filter="url(#shShadow)"/>`);
  out.push(`<path d="${shieldPath(cx, cy + 16, 1)}" fill="url(#shBack)"/>`);
  out.push(`<path d="${shieldPath(cx, cy, 1)}" fill="url(#shFront)"/>`);
  // glass: left half lighter + soft inner rim
  out.push(`<g clip-path="url(#shClip)">`);
  out.push(`<rect x="${cx - 200}" y="${cy - 210}" width="400" height="440" fill="url(#shGlass)"/>`);
  out.push(`<path d="${shieldPath(cx, cy + 6, 0.965)}" fill="none" stroke="#FFFFFF" stroke-opacity="0.3" stroke-width="3" filter="url(#rim)"/>`);
  out.push(`</g>`);

  // location arrow (navigation glyph), pointing up-right
  const s = 7.2;
  const ax = cx - 12 * s + 4;
  const ay = cy - 12 * s + 6;
  const arrow = `M${f(ax + 3 * s)},${f(ay + 11 * s)} L${f(ax + 22 * s)},${f(ay + 2 * s)} L${f(ax + 13 * s)},${f(ay + 21 * s)} L${f(ax + 11 * s)},${f(ay + 13 * s)} Z`;
  out.push(`<path d="${arrow}" fill="#06185A" opacity="0.35" transform="translate(8 14)" filter="url(#arrowShadow)" stroke="#06185A" stroke-width="18" stroke-linejoin="round"/>`);
  out.push(`<path d="${arrow}" fill="url(#arrowW)" stroke="url(#arrowW)" stroke-width="18" stroke-linejoin="round"/>`);

  return svgDoc(W, H, out.join(''), defs);
}

/* ------------------------------------------------------------------ */
/* Empty state — light map disc with a dashed radius                   */
/* ------------------------------------------------------------------ */

function empty(t) {
  const W = 900;
  const H = 720;
  const cx = 450;
  const cy = 360;
  const R = 300;
  const dark = t === THEMES.dark;
  const out = [];
  let defs =
    rad('fade', [
      [0, '#FFFFFF', 1],
      [0.62, '#FFFFFF', 1],
      [1, '#FFFFFF', 0],
    ]) +
    `<mask id="m"><circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#fade)"/></mask>` +
    blur('ps', 7) +
    rad('zone', [
      [0, t.accent, 0.16],
      [1, t.accent, 0.05],
    ]);

  const g = [];
  g.push(`<rect x="${cx - R}" y="${cy - R}" width="${2 * R}" height="${2 * R}" fill="${t.ground}"/>`);
  // blocks
  const blocks = [
    [-300, -300, 170, 150], [-110, -300, 190, 150], [100, -300, 200, 110],
    [-300, -126, 120, 160], [148, -166, 160, 120],
    [-300, 58, 170, 120], [160, -22, 140, 190],
    [-300, 200, 170, 110], [-110, 196, 180, 110], [96, 190, 210, 120],
  ];
  for (const [x, y, w, h] of blocks) g.push(`<rect x="${cx + x + 8}" y="${cy + y + 8}" width="${w - 16}" height="${h - 16}" rx="10" fill="${t.blockTop}" opacity="${dark ? 0.9 : 0.85}"/>`);
  // park + water
  g.push(`<path d="M${cx + 120},${cy + 330} C${cx + 150},${cy + 230} ${cx + 230},${cy + 210} ${cx + 330},${cy + 150} L${cx + 330},${cy + 330} Z" fill="${t.water}"/>`);
  // streets
  const road = (d, w) => `<path d="${d}" fill="none" stroke="${t.road}" stroke-width="${w}" stroke-linecap="round"/>`;
  g.push(road(`M${cx - R},${cy - 140} L${cx + R},${cy - 160}`, 18));
  g.push(road(`M${cx - R},${cy + 180} L${cx + R},${cy + 170}`, 14));
  g.push(road(`M${cx - 120},${cy - R} L${cx - 130},${cy + R}`, 16));
  g.push(road(`M${cx + 130},${cy - R} C${cx + 120},${cy - 40} ${cx + 150},${cy + 60} ${cx + 110},${cy + R}`, 18));
  g.push(road(`M${cx - R},${cy + 40} L${cx - 130},${cy + 40}`, 8));
  out.push(`<g mask="url(#m)">${g.join('')}</g>`);

  // dashed radius
  out.push(`<circle cx="${cx}" cy="${cy}" r="128" fill="url(#zone)"/>`);
  out.push(`<circle cx="${cx}" cy="${cy}" r="128" fill="none" stroke="${t.accent}" stroke-opacity="0.8" stroke-width="4" stroke-dasharray="14 12" stroke-linecap="round"/>`);
  // pin
  out.push(`<ellipse cx="${cx + 4}" cy="${cy + 2}" rx="22" ry="8" fill="${t.shadow}" opacity="${dark ? 0.6 : 0.25}" filter="url(#ps)"/>`);
  const pin = glossyPin('ep', t, cx, cy - 98, 42, cy);
  defs += pin.defs;
  out.push(pin.body);

  return svgDoc(W, H, out.join(''), defs);
}

/* ------------------------------------------------------------------ */
/* Onboarding — "Ajusta el radio": pin, geofence ring, radius slider    */
/* ------------------------------------------------------------------ */

function onboardingRadius(t) {
  const W = 1200;
  const H = 1000;
  const cx = 600;
  const cy = 420;
  const R = 380;
  const dark = t === THEMES.dark;
  const zr = 168;
  const out = [];
  let defs =
    rad('rfade', [
      [0, '#FFFFFF', 1],
      [0.6, '#FFFFFF', 1],
      [1, '#FFFFFF', 0],
    ]) +
    `<mask id="rm"><circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#rfade)"/></mask>` +
    rad('rzone', [
      [0, t.accent, 0.2],
      [0.8, t.accent, 0.12],
      [1, t.accent, 0.08],
    ]) +
    blur('rps', 7) +
    blur('knobSh', 8) +
    blur('cardSh', 22) +
    blur('thumbSh', 6);

  // ---- soft top-down map, faded at the edges
  const g = [];
  g.push(`<rect x="${cx - R}" y="${cy - R}" width="${2 * R}" height="${2 * R}" fill="${t.ground}"/>`);
  const blocks = [
    [-380, -380, 200, 170], [-160, -380, 220, 150], [80, -380, 300, 130],
    [-380, -190, 140, 190], [190, -230, 190, 150], [-380, 20, 190, 150],
    [200, -60, 180, 220], [-380, 190, 200, 190], [-160, 200, 210, 180], [70, 190, 310, 190],
  ];
  for (const [x, y, w, h] of blocks)
    g.push(`<rect x="${cx + x + 10}" y="${cy + y + 10}" width="${w - 20}" height="${h - 20}" rx="12" fill="${t.blockTop}" opacity="${dark ? 0.9 : 0.85}"/>`);
  g.push(`<path d="M${cx - 380},${cy + 300} C${cx - 300},${cy + 230} ${cx - 220},${cy + 260} ${cx - 120},${cy + 380} L${cx - 380},${cy + 380} Z" fill="${t.park}"/>`);
  g.push(`<path d="M${cx + 150},${cy - 380} C${cx + 190},${cy - 300} ${cx + 290},${cy - 270} ${cx + 380},${cy - 280} L${cx + 380},${cy - 380} Z" fill="${t.water}"/>`);
  const road = (d, w) => `<path d="${d}" fill="none" stroke="${t.road}" stroke-width="${w}" stroke-linecap="round"/>`;
  g.push(road(`M${cx - R},${cy - 180} L${cx + R},${cy - 200}`, 20));
  g.push(road(`M${cx - R},${cy + 190} L${cx + R},${cy + 176}`, 16));
  g.push(road(`M${cx - 150},${cy - R} L${cx - 162},${cy + R}`, 18));
  g.push(road(`M${cx + 160},${cy - R} C${cx + 150},${cy - 40} ${cx + 186},${cy + 60} ${cx + 140},${cy + R}`, 20));
  out.push(`<g mask="url(#rm)">${g.join('')}</g>`);

  // ---- ghost of the next size (it can grow) + the live radius
  out.push(`<circle cx="${cx}" cy="${cy}" r="${zr + 70}" fill="none" stroke="${t.accent}" stroke-opacity="0.32" stroke-width="3" stroke-dasharray="12 12" stroke-linecap="round"/>`);
  out.push(`<circle cx="${cx}" cy="${cy}" r="${zr}" fill="url(#rzone)" stroke="${t.accent}" stroke-opacity="0.9" stroke-width="4"/>`);

  // ---- resize knob on the ring edge (east), with a soft travel hint
  const kx = cx + zr;
  const ky = cy;
  out.push(`<path d="M${kx + 34},${ky} L${kx + 58},${ky}" stroke="${t.accent}" stroke-opacity="0.45" stroke-width="4" stroke-linecap="round"/>`);
  out.push(`<path d="M${kx + 50},${ky - 8} L${kx + 58},${ky} L${kx + 50},${ky + 8}" fill="none" stroke="${t.accent}" stroke-opacity="0.45" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`);
  out.push(`<circle cx="${kx + 2}" cy="${ky + 6}" r="22" fill="${t.shadow}" opacity="${dark ? 0.6 : 0.22}" filter="url(#knobSh)"/>`);
  out.push(`<circle cx="${kx}" cy="${ky}" r="22" fill="${dark ? '#F5F5F7' : '#FFFFFF'}"/>`);
  out.push(`<circle cx="${kx}" cy="${ky}" r="8" fill="${t.accent}"/>`);

  // ---- pin at the center
  out.push(`<ellipse cx="${cx + 4}" cy="${cy + 2}" rx="24" ry="8" fill="${t.shadow}" opacity="${dark ? 0.6 : 0.25}" filter="url(#rps)"/>`);
  const pin = glossyPin('rp', t, cx, cy - 104, 46, cy);
  defs += pin.defs;
  out.push(pin.body);

  // ---- floating radius slider
  const sw = 600;
  const sh = 104;
  const sx = cx - sw / 2;
  const sy = 840;
  out.push(`<rect x="${sx + 6}" y="${sy + 20}" width="${sw}" height="${sh}" rx="${sh / 2}" fill="${t.shadow}" opacity="${t.shadowOpacity + 0.04}" filter="url(#cardSh)"/>`);
  out.push(`<rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" rx="${sh / 2}" fill="${t.card}" opacity="${t.cardOpacity}"/>`);
  if (dark) out.push(`<rect x="${sx + 0.75}" y="${sy + 0.75}" width="${sw - 1.5}" height="${sh - 1.5}" rx="${sh / 2 - 0.75}" fill="none" stroke="#FFFFFF" stroke-opacity="0.08" stroke-width="1.5"/>`);
  const tx0 = sx + 64;
  const tx1 = sx + sw - 64;
  const ty = sy + sh / 2;
  const tv = tx0 + (tx1 - tx0) * 0.58;
  out.push(`<line x1="${tx0}" y1="${ty}" x2="${tx1}" y2="${ty}" stroke="${dark ? '#2A2C34' : '#E6E6EC'}" stroke-width="8" stroke-linecap="round"/>`);
  out.push(`<line x1="${tx0}" y1="${ty}" x2="${f(tv)}" y2="${ty}" stroke="${t.accent}" stroke-width="8" stroke-linecap="round"/>`);
  out.push(`<circle cx="${f(tv + 1)}" cy="${ty + 4}" r="24" fill="${t.shadow}" opacity="${dark ? 0.6 : 0.2}" filter="url(#thumbSh)"/>`);
  out.push(`<circle cx="${f(tv)}" cy="${ty}" r="24" fill="${dark ? '#F5F5F7' : '#FFFFFF'}"/>`);
  if (!dark) out.push(`<circle cx="${f(tv)}" cy="${ty}" r="23.5" fill="none" stroke="#09090D" stroke-opacity="0.06" stroke-width="1"/>`);

  return svgDoc(W, H, out.join(''), defs);
}

/* ------------------------------------------------------------------ */
/* Render                                                              */
/* ------------------------------------------------------------------ */

const targets = [
  { name: 'icon', dir: OUT, file: 'icon.png', svg: appIcon },
  { name: 'android-icon-foreground', dir: OUT, file: 'android-icon-foreground.png', svg: androidForeground },
  { name: 'android-icon-background', dir: OUT, file: 'android-icon-background.png', svg: androidBackground },
  { name: 'android-icon-monochrome', dir: OUT, file: 'android-icon-monochrome.png', svg: androidMonochrome },
  { name: 'splash-icon', dir: OUT, file: 'splash-icon.png', svg: splashIcon },
  { name: 'favicon', dir: OUT, file: 'favicon.png', svg: appIcon, size: 48, round: true },  ...['light', 'dark'].flatMap((mode) => {
    const sfx = mode === 'dark' ? '-dark' : '';
    const t = THEMES[mode];
    return [
      { name: `onboarding-1${sfx}`, dir: ILL, file: `onboarding-1${sfx}.png`, svg: () => onboarding1(t) },
      { name: `onboarding-2${sfx}`, dir: ILL, file: `onboarding-2${sfx}.png`, svg: () => onboarding2(t) },
      { name: `onboarding-3${sfx}`, dir: ILL, file: `onboarding-3${sfx}.png`, svg: () => onboarding3(t) },
      { name: `onboarding-radius${sfx}`, dir: ILL, file: `onboarding-radius${sfx}.png`, svg: () => onboardingRadius(t) },
      { name: `empty${sfx}`, dir: ILL, file: `empty${sfx}.png`, svg: () => empty(t) },
    ];
  }),
];

await mkdir(ILL, { recursive: true });

for (const tg of targets) {
  if (filters.length && !filters.some((q) => tg.name.includes(q))) continue;
  const svg = tg.svg();
  if (DUMP_SVG) await writeFile(join(tg.dir, tg.file.replace(/\.png$/, '.svg')), svg);
  let img = sharp(Buffer.from(svg));
  if (tg.size) {
    img = sharp(await img.png().toBuffer()).resize(tg.size, tg.size, { kernel: 'lanczos3' });
    if (tg.round) {
      const r = Math.round(tg.size * 0.225);
      const mask = Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${tg.size}" height="${tg.size}"><rect width="${tg.size}" height="${tg.size}" rx="${r}" fill="#fff"/></svg>`,
      );
      img = sharp(await img.png().toBuffer()).composite([{ input: mask, blend: 'dest-in' }]);
    }
  }
  const out = join(tg.dir, tg.file);
  const info = await img.png({ compressionLevel: 9, adaptiveFiltering: true }).toFile(out);
  console.log(`${tg.file.padEnd(34)} ${info.width}x${info.height}  ${(info.size / 1024).toFixed(1)} KB`);
}
