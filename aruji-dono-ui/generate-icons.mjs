#!/usr/bin/env node
/**
 * generate-icons.mjs
 *
 * Generates the minimum set of icon files required by Tauri 2.0 on all platforms.
 * Uses only Node.js built-ins (no extra npm packages needed).
 *
 * Usage:  node generate-icons.mjs
 *
 * What it creates in src-tauri/icons/:
 *   32x32.png, 128x128.png, 128x128@2x.png  — Linux / generic
 *   icon.icns                                 — macOS
 *   icon.ico                                  — Windows (required by tauri-build)
 *
 * For a real app, replace this with:
 *   npx tauri icon ./app-icon.png
 * which accepts any 1024×1024 PNG and auto-generates everything.
 */

import { writeFileSync, mkdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const iconsDir = join(__dirname, "src-tauri", "icons");
mkdirSync(iconsDir, { recursive: true });

// ── Minimal valid PNG builder ────────────────────────────────────────────────
import { createHash } from "crypto";
import { deflateSync } from "zlib";

function crc32(buf) {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c;
  }
  let crc = 0xffffffff;
  for (const byte of buf) crc = table[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const t = Buffer.from(type, "ascii");
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, crcBuf]);
}

function makePng(size, r, g, b) {
  // IHDR
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 2;  // color type RGB
  ihdr[10] = ihdr[11] = ihdr[12] = 0;

  // Raw image data: filter byte (0) + RGB per row
  const raw = Buffer.alloc(size * (1 + size * 3));
  for (let y = 0; y < size; y++) {
    const row = y * (1 + size * 3);
    raw[row] = 0; // filter none
    for (let x = 0; x < size; x++) {
      const px = row + 1 + x * 3;
      // Simple gradient so the icon looks intentional
      raw[px]     = Math.min(255, r + Math.floor((x / size) * 40));
      raw[px + 1] = Math.min(255, g + Math.floor((y / size) * 40));
      raw[px + 2] = b;
    }
  }

  const compressed = deflateSync(raw);
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", compressed),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ── PNG files ────────────────────────────────────────────────────────────────
const COLOR = [100, 108, 255]; // #646cff — matches the UI accent

const pngs = [
  ["32x32.png",      32],
  ["128x128.png",   128],
  ["128x128@2x.png",256],  // @2x = double the logical size
];

for (const [name, size] of pngs) {
  writeFileSync(join(iconsDir, name), makePng(size, ...COLOR));
  console.log(`✔  icons/${name}`);
}

// ── icon.ico (Windows) ───────────────────────────────────────────────────────
// ICO = directory + embedded 32×32 BMP (32-bit ARGB).
// tauri-build only needs the file to exist and be valid; installer tooling
// will replace it with a proper icon from your build pipeline.
function makeIco() {
  const size = 32;
  // DIB header (BITMAPINFOHEADER = 40 bytes)
  const dib = Buffer.alloc(40 + size * size * 4);
  dib.writeUInt32LE(40, 0);          // header size
  dib.writeInt32LE(size, 4);         // width
  dib.writeInt32LE(size * 2, 8);     // height (×2 = XOR+AND masks)
  dib.writeUInt16LE(1, 12);          // planes
  dib.writeUInt16LE(32, 14);         // bpp
  dib.writeUInt32LE(0, 16);          // compression (none)
  // pixel data (BGRA, bottom-up)
  for (let y = size - 1; y >= 0; y--) {
    for (let x = 0; x < size; x++) {
      const off = 40 + ((size - 1 - y) * size + x) * 4;
      const r = Math.min(255, COLOR[0] + Math.floor((x / size) * 40));
      const g = Math.min(255, COLOR[1] + Math.floor((y / size) * 40));
      dib[off]     = COLOR[2]; // B
      dib[off + 1] = g;        // G
      dib[off + 2] = r;        // R
      dib[off + 3] = 255;      // A
    }
  }

  // ICO directory
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);   // reserved
  header.writeUInt16LE(1, 2);   // type: icon
  header.writeUInt16LE(1, 4);   // count: 1 image

  const entry = Buffer.alloc(16);
  entry[0] = size;  // width  (0 = 256)
  entry[1] = size;  // height
  entry[2] = 0;     // color count
  entry[3] = 0;     // reserved
  entry.writeUInt16LE(1, 4);           // planes
  entry.writeUInt16LE(32, 6);          // bpp
  entry.writeUInt32LE(dib.length, 8);  // size of image data
  entry.writeUInt32LE(22, 12);         // offset (6 header + 16 entry)

  return Buffer.concat([header, entry, dib]);
}

writeFileSync(join(iconsDir, "icon.ico"), makeIco());
console.log("✔  icons/icon.ico");

// ── icon.icns (macOS) ────────────────────────────────────────────────────────
// ICNS = magic + chunks. We embed one 128×128 PNG in the 'ic07' slot.
// macOS will accept this for development; use `tauri icon` for production.
function makeIcns() {
  const png = makePng(128, ...COLOR);
  const magic = Buffer.from("icns", "ascii");

  const chunkType = Buffer.from("ic07", "ascii"); // 128×128 PNG
  const chunkLen = Buffer.alloc(4);
  chunkLen.writeUInt32BE(8 + png.length);

  const totalLen = Buffer.alloc(4);
  totalLen.writeUInt32BE(8 + 8 + png.length);

  return Buffer.concat([magic, totalLen, chunkType, chunkLen, png]);
}

writeFileSync(join(iconsDir, "icon.icns"), makeIcns());
console.log("✔  icons/icon.icns");

console.log("\nDone! For production, replace placeholders with:");
console.log("  npx tauri icon ./your-1024x1024-icon.png\n");
