#!/usr/bin/env node
/**
 * Generates Google Play Console mandatory visual assets in `store-assets/`:
 *  - play-store-icon-512.png (512x512, 32-bit PNG, < 1024 KB)
 *  - play-store-feature-1024x500.png (1024x500 Feature Graphic)
 */
import { Buffer } from 'node:buffer';
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ICON_1024 = join(ROOT, 'assets', 'images', 'icon.png');
const OUT = join(ROOT, 'store-assets');

await mkdir(OUT, { recursive: true });

// 1. 512x512 High-Res Play Store Icon
const iconOut = join(OUT, 'play-store-icon-512.png');
const iconInfo = await sharp(ICON_1024)
  .resize(512, 512, { kernel: 'lanczos3' })
  .png({ compressionLevel: 9 })
  .toFile(iconOut);
console.log(`play-store-icon-512.png            ${iconInfo.width}x${iconInfo.height}  ${(iconInfo.size / 1024).toFixed(1)} KB`);

// 2. 1024x500 Play Store Feature Graphic (Horizon-Compass Sculptural Emblem)
const f = (n) => Math.round(n * 100) / 100;
const cx = 776;
const cy = 250;
const s = 0.42;

const r1 = 360 * s;
const r2 = 297 * s;
const c2x = cx + 35 * s;
const c2y = cy - 35 * s;
const eclipse =
  `M${f(cx)},${f(cy - r1)} A${f(r1)},${f(r1)} 0 1 0 ${f(cx)},${f(cy + r1)} A${f(r1)},${f(r1)} 0 1 0 ${f(cx)},${f(cy - r1)} Z ` +
  `M${f(c2x)},${f(c2y - r2)} A${f(r2)},${f(r2)} 0 1 1 ${f(c2x)},${f(c2y + r2)} A${f(r2)},${f(r2)} 0 1 1 ${f(c2x)},${f(c2y - r2)} Z`;

const dL = `M${f(cx + 202 * s)},${f(cy - 202 * s)} L${f(cx - 200 * s)},${f(cy - 45 * s)} L${f(cx - 44 * s)},${f(cy + 44 * s)} Z`;
const dR = `M${f(cx + 202 * s)},${f(cy - 202 * s)} L${f(cx - 44 * s)},${f(cy + 44 * s)} L${f(cx + 45 * s)},${f(cy + 200 * s)} Z`;

const featureSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="500" viewBox="0 0 1024 500">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0D1426"/>
      <stop offset="0.52" stop-color="#070A12"/>
      <stop offset="1" stop-color="#030509"/>
    </linearGradient>
    <radialGradient id="auraR" cx="0.78" cy="0.44" r="0.52">
      <stop offset="0" stop-color="#2E60ED" stop-opacity="0.42"/>
      <stop offset="0.6" stop-color="#1E4FD8" stop-opacity="0.1"/>
      <stop offset="1" stop-color="#1E4FD8" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="eRing" x1="0.12" y1="0.88" x2="0.88" y2="0.12">
      <stop offset="0" stop-color="#FFFFFF"/>
      <stop offset="0.6" stop-color="#E6EEFF"/>
      <stop offset="1" stop-color="#7CA4FF"/>
    </linearGradient>
    <linearGradient id="dRight" x1="0.15" y1="0.15" x2="0.9" y2="0.9">
      <stop offset="0" stop-color="#88AEFF"/>
      <stop offset="0.5" stop-color="#477BFF"/>
      <stop offset="1" stop-color="#1E4FD8"/>
    </linearGradient>
  </defs>

  <rect width="1024" height="500" fill="url(#bg)"/>
  <rect width="1024" height="500" fill="url(#auraR)"/>

  <!-- Subtle architectural radar horizon -->
  <circle cx="${cx}" cy="${cy}" r="228" fill="none" stroke="#4E80FF" stroke-opacity="0.1" stroke-width="1"/>
  <circle cx="${cx}" cy="${cy}" r="316" fill="none" stroke="#4E80FF" stroke-opacity="0.05" stroke-width="1"/>
  <circle cx="${f(cx + 8)}" cy="${f(cy - 8)}" r="92" fill="none" stroke="#85ABFF" stroke-opacity="0.22" stroke-width="2.5"/>

  <!-- Gael Horizon-Compass Emblem -->
  <path d="${eclipse}" fill="url(#eRing)" fill-rule="evenodd"/>
  <path d="${dL}" fill="#FFFFFF"/>
  <path d="${dR}" fill="url(#dRight)"/>

  <!-- Editorial Typography -->
  <text x="84" y="228" fill="#F5F5F7" font-family="Segoe UI, Inter, -apple-system, Helvetica Neue, Arial, sans-serif" font-size="88" font-weight="700" letter-spacing="-3.2">Gael</text>
  <text x="88" y="284" fill="#A8B3CF" font-family="Segoe UI, Inter, -apple-system, Helvetica Neue, Arial, sans-serif" font-size="28" font-weight="400" letter-spacing="-0.4">Tu destino te despierta.</text>
</svg>
`;

const featOut = join(OUT, 'play-store-feature-1024x500.png');
const featInfo = await sharp(Buffer.from(featureSvg))
  .png({ compressionLevel: 9 })
  .toFile(featOut);
console.log(`play-store-feature-1024x500.png    ${featInfo.width}x${featInfo.height}  ${(featInfo.size / 1024).toFixed(1)} KB`);
