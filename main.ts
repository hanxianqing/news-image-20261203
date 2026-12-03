// news-image-20261203 — "Sum up 3 December's world news in one image".
// A Node 22 program (standard library only) that draws one 1024x1024 PNG
// summing up Thursday 3 December 2026 and writes it to
// $MAKEFUN_OUTPUT_DIR/entry.png. Deterministic: no clock, no randomness,
// no network — two runs produce byte-identical output.
//
// The picture is a newspaper front page: a masthead naming the day, 13
// drawn scenes (Beijing, Washington, California, Delhi, Mauritania,
// markets, Kyiv, Geneva, Syria, Lebanon, Bangkok, sport, word of the year),
// 31 more dated stories grouped in 11 region blocks, a small world map
// with story dots, a day-in-UTC strip, and an audit footer. Every story
// happened, or was first reported, on 3 December 2026 in some time zone;
// the two deaths named (Buffett, Caine) are dated 1 December in the text
// and appear only as tributes reported on 3 December. Each story carries
// the outlet(s) that reported it.
//
// Run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join } from 'node:path';

const W = 1024;
const H = 1024;

// ---- palette: warm newsprint paper, dark ink, one accent per region ----
const PAPER: RGB = [247, 241, 227];
const PAPER2: RGB = [238, 229, 205];
const INK: RGB = [24, 28, 38];
const INK_SOFT: RGB = [74, 78, 88];
const NAVY: RGB = [18, 38, 66];
const NAVY2: RGB = [28, 56, 96];
const RED: RGB = [178, 44, 36];
const GOLD: RGB = [196, 138, 28];
const TEAL: RGB = [18, 110, 108];
const GREEN: RGB = [46, 110, 58];
const ORANGE: RGB = [198, 96, 24];
const BLUE: RGB = [46, 92, 168];
const PURPLE: RGB = [104, 72, 150];
const BROWN: RGB = [122, 82, 44];
const SKY: RGB = [168, 198, 222];
const SKY2: RGB = [120, 160, 200];
const SEA: RGB = [36, 90, 140];
const WHITE: RGB = [255, 255, 255];
const LINE: RGB = [190, 178, 150];
const GREY: RGB = [140, 140, 140];

type RGB = [number, number, number];

// ---- pixel canvas -------------------------------------------------------
const px = new Uint8Array(W * H * 3);
function fill(c: RGB): void {
  for (let i = 0; i < W * H; i++) {
    px[i * 3] = c[0]; px[i * 3 + 1] = c[1]; px[i * 3 + 2] = c[2];
  }
}
function set(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let j = Math.max(0, y); j < Math.min(H, y + h); j++)
    for (let i = Math.max(0, x); i < Math.min(W, x + w); i++) set(i, j, c);
}
function hline(x: number, y: number, w: number, c: RGB): void { rect(x, y, w, 1, c); }
function vline(x: number, y: number, h: number, c: RGB): void { rect(x, y, 1, h, c); }
function box(x: number, y: number, w: number, h: number, c: RGB): void {
  hline(x, y, w, c); hline(x, y + h - 1, w, c);
  vline(x, y, h, c); vline(x + w - 1, y, h, c);
}
function line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, x = x0, y = y0;
  for (;;) {
    set(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
}
function circle(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = -r; y <= r; y++)
    for (let x = -r; x <= r; x++)
      if (x * x + y * y <= r * r) set(cx + x, cy + y, c);
}
function ring(cx: number, cy: number, r: number, c: RGB): void {
  for (let a = 0; a < 360; a += 2) {
    const t = (a * Math.PI) / 180;
    set(Math.round(cx + r * Math.cos(t)), Math.round(cy + r * Math.sin(t)), c);
  }
}
function tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
  const minX = Math.max(0, Math.min(x0, x1, x2)), maxX = Math.min(W - 1, Math.max(x0, x1, x2));
  const minY = Math.max(0, Math.min(y0, y1, y2)), maxY = Math.min(H - 1, Math.max(y0, y1, y2));
  const d = (x: number, y: number, ax: number, ay: number, bx: number, by: number): number =>
    (x - bx) * (ay - by) - (ax - bx) * (y - by);
  for (let y = minY; y <= maxY; y++)
    for (let x = minX; x <= maxX; x++) {
      const a = d(x, y, x0, y0, x1, y1), b = d(x, y, x1, y1, x2, y2), cc = d(x, y, x2, y2, x0, y0);
      if ((a >= 0 && b >= 0 && cc >= 0) || (a <= 0 && b <= 0 && cc <= 0)) set(x, y, c);
    }
}
// A dome: a filled half-ellipse sitting on y, width w, height h.
function dome(cx: number, y: number, w: number, h: number, c: RGB): void {
  const rx = w / 2;
  for (let j = 0; j < h; j++) {
    const t = j / h;
    const half = rx * Math.sqrt(Math.max(0, 1 - t * t));
    rect(Math.round(cx - half), y - j, Math.round(half * 2), 1, c);
  }
}

// ---- 5x7 bitmap font (uppercase, digits, punctuation) -------------------
const GLYPHS: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 27, 17], X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
  '0': [14, 17, 19, 21, 25, 17, 14], '1': [4, 12, 4, 4, 4, 4, 14],
  '2': [14, 17, 1, 6, 8, 16, 31], '3': [31, 2, 4, 2, 1, 17, 14],
  '4': [2, 6, 10, 18, 31, 2, 2], '5': [31, 16, 30, 1, 1, 17, 14],
  '6': [6, 8, 16, 30, 17, 17, 14], '7': [31, 1, 2, 4, 8, 8, 8],
  '8': [14, 17, 17, 14, 17, 17, 14], '9': [14, 17, 17, 15, 1, 2, 12],
  ' ': [0, 0, 0, 0, 0, 0, 0], '.': [0, 0, 0, 0, 0, 12, 12],
  ',': [0, 0, 0, 0, 12, 4, 8], '-': [0, 0, 0, 14, 0, 0, 0],
  "'": [4, 4, 8, 0, 0, 0, 0], '!': [4, 4, 4, 4, 4, 0, 4],
  '?': [14, 17, 1, 6, 4, 0, 4], '(': [2, 4, 8, 8, 8, 4, 2],
  ')': [8, 4, 2, 2, 2, 4, 8], '/': [1, 2, 2, 4, 8, 8, 16],
  '%': [25, 26, 2, 4, 8, 11, 19], '&': [12, 18, 20, 8, 21, 18, 13],
  '$': [4, 15, 20, 14, 5, 30, 4], '+': [0, 4, 4, 31, 4, 4, 0],
  '=': [0, 0, 31, 0, 31, 0, 0], ';': [0, 12, 0, 0, 12, 4, 8],
  ':': [0, 0, 12, 0, 12, 0, 0], '"': [10, 10, 0, 0, 0, 0, 0],
  '*': [0, 4, 21, 14, 21, 4, 0], '•': [0, 0, 4, 14, 14, 4, 0],
  '[': [14, 8, 8, 8, 8, 8, 14], ']': [14, 2, 2, 2, 2, 2, 14],
  '_': [0, 0, 0, 0, 0, 0, 31],
  '<': [2, 4, 8, 16, 8, 4, 2], 'x': [0, 17, 10, 4, 10, 17, 0],
  '>': [8, 4, 2, 1, 2, 4, 8], '\\': [16, 8, 8, 4, 2, 2, 1],
  '|': [4, 4, 4, 4, 4, 4, 4], '^': [4, 10, 17, 0, 0, 0, 0],
  '~': [0, 0, 10, 21, 0, 0, 0], '·': [0, 0, 0, 12, 12, 0, 0],
};
/** Width of `s` at scale `sc` in pixels (6px advance per glyph). */
function textW(s: string, sc: number): number {
  return s.length === 0 ? 0 : s.length * 6 * sc - sc;
}
/** Draw `s` (uppercased) at (x, y), scale `sc`, colour `c`. Returns width. */
function text(x: number, y: number, sc: number, s: string, c: RGB): number {
  const str = s.toUpperCase();
  for (let k = 0; k < str.length; k++) {
    const g = GLYPHS[str[k]!] ?? GLYPHS['?']!;
    for (let r = 0; r < 7; r++)
      for (let col = 0; col < 5; col++)
        if ((g[r]! >> (4 - col)) & 1)
          rect(x + k * 6 * sc + col * sc, y + r * sc, sc, sc, c);
  }
  return textW(str, sc);
}
/** Centre `s` on `cx` at y, scale `sc`. */
function textC(cx: number, y: number, sc: number, s: string, c: RGB): void {
  text(cx - Math.floor(textW(s.toUpperCase(), sc) / 2), y, sc, s, c);
}
/** Word-wrap `s` to lines of at most `max` characters. */
function wrap(s: string, max: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if (cur === '') cur = w;
    else if (cur.length + 1 + w.length <= max) cur += ' ' + w;
    else { lines.push(cur); cur = w; }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}
/** Draw wrapped text; returns the y after the last line. */
function textBlock(x: number, y: number, sc: number, s: string, maxChars: number, c: RGB, lh?: number): number {
  const lines = wrap(s, maxChars);
  const step = lh ?? (7 * sc + 2);
  for (const ln of lines) { text(x, y, sc, ln, c); y += step; }
  return y;
}

// ---- PNG encoding (RGB, 8-bit, filter 0) ---------------------------------
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
function encodePNG(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---- drawn scenes --------------------------------------------------------
// Each scene draws inside (x, y, w, h): sky, ground, then its subject.
// A person: head circle + body; a flag: pole + coloured stripes.

// 1. BEIJING — Xi meets Kim: Great Hall columns, two flags, two figures.
function sceneBeijing(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, SKY);
  rect(x, y + h - 26, w, 26, [150, 120, 90]);
  // Great Hall: roof + columns
  tri(x + 8, y + 34, x + w - 8, y + 34, x + w / 2, y + 8, RED);
  rect(x + 8, y + 34, w - 16, 6, RED);
  for (let i = 0; i < 6; i++) rect(x + 18 + i * ((w - 40) / 5), y + 40, 8, h - 66, [250, 240, 210]);
  // flags: China red with stars, North Korea blue-white-red
  vline(x + 22, y + 44, 30, INK); rect(x + 22, y + 44, 26, 16, RED);
  circle(x + 29, y + 51, 2, GOLD);
  vline(x + w - 48, y + 44, 30, INK);
  rect(x + w - 48, y + 44, 26, 16, BLUE); rect(x + w - 48, y + 49, 26, 6, WHITE); rect(x + w - 48, y + 55, 26, 5, RED);
  // two figures shaking hands
  person(x + w / 2 - 46, y + h - 58, 26, NAVY);
  person(x + w / 2 + 20, y + h - 58, 26, INK);
  line(x + w / 2 - 22, y + h - 42, x + w / 2 + 18, y + h - 42, [230, 200, 170]);
  circle(x + w / 2 - 2, y + h - 42, 3, [230, 200, 170]);
}
function person(x: number, y: number, ht: number, suit: RGB): void {
  const head = Math.max(4, Math.round(ht * 0.22));
  circle(x + Math.round(ht * 0.16), y + head, head, [232, 196, 160]);
  rect(x, y + head * 2 + 1, Math.round(ht * 0.34), ht - head * 2, suit);
  rect(x + Math.round(ht * 0.1), y + head * 2 + 1, 4, 10, WHITE);
}

// 2. WASHINGTON — Capitol dome under a dark sky.
function sceneCapitol(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [52, 68, 96]);
  circle(x + w - 34, y + 22, 10, [250, 240, 200]);
  rect(x, y + h - 18, w, 18, [70, 80, 70]);
  const cx = x + w / 2;
  rect(cx - 58, y + h - 62, 116, 44, WHITE);
  dome(cx, y + h - 62, 76, 34, WHITE);
  rect(cx - 3, y + h - 100, 6, 10, WHITE);
  circle(cx, y + h - 102, 3, GOLD);
  for (let i = 0; i < 5; i++) rect(cx - 48 + i * 20, y + h - 56, 6, 38, [200, 205, 210]);
  vline(x + 18, y + 30, 34, INK); rect(x + 18, y + 30, 22, 13, RED);
  rect(x + 18, y + 34, 22, 2, WHITE); rect(x + 18, y + 38, 22, 2, WHITE);
}

// 3. CALIFORNIA — storm rain, flooded street, stranded car.
function sceneStorm(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [96, 104, 116]);
  for (let i = 0; i < 7; i++) {
    const cx = x + 14 + i * ((w - 20) / 6);
    circle(cx, y + 14, 12, [130, 138, 150]);
    circle(cx + 12, y + 18, 10, [130, 138, 150]);
  }
  for (let i = 0; i < 26; i++) {
    const rx = x + ((i * 37) % w), ry = y + 30 + ((i * 23) % (h - 60));
    line(rx, ry, rx - 5, ry + 12, [200, 215, 230]);
  }
  rect(x, y + h - 34, w, 34, [120, 96, 60]);
  rect(x, y + h - 40, w, 6, [90, 70, 130]);
  // stranded car, half in water
  const cx = x + w / 2 - 44;
  rect(cx, y + h - 58, 88, 18, RED);
  rect(cx + 16, y + h - 74, 56, 18, RED);
  rect(cx + 22, y + h - 70, 18, 12, SKY); rect(cx + 46, y + h - 70, 18, 12, SKY);
  circle(cx + 20, y + h - 38, 8, INK); circle(cx + 68, y + h - 38, 8, INK);
  // leaning house
  rect(x + 14, y + h - 66, 34, 26, [180, 150, 110]);
  tri(x + 12, y + h - 66, x + 50, y + h - 66, x + 31, y + h - 80, BROWN);
}

// 4. NEW DELHI — parliament building with tricolour flag.
function sceneDelhi(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [250, 220, 170]);
  circle(x + w - 30, y + 20, 12, GOLD);
  rect(x, y + h - 20, w, 20, [120, 150, 90]);
  const cx = x + w / 2;
  rect(cx - 66, y + h - 58, 132, 38, [232, 214, 176]);
  dome(cx, y + h - 58, 60, 26, [210, 120, 60]);
  for (let i = 0; i < 6; i++) rect(cx - 58 + i * 20, y + h - 52, 7, 32, [200, 180, 140]);
  vline(x + 20, y + 26, 36, INK);
  rect(x + 20, y + 26, 24, 5, [255, 153, 51]); rect(x + 20, y + 31, 24, 5, WHITE);
  rect(x + 20, y + 36, 24, 5, GREEN);
  circle(x + 32, y + 33, 2, NAVY2);
}

// 5. MAURITANIA — small boat on rough sea, rescue light.
function sceneBoat(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [70, 90, 110]);
  circle(x + w - 30, y + 18, 11, [250, 240, 200]);
  const seaY = y + Math.floor(h * 0.55);
  rect(x, seaY, w, h - seaY, SEA);
  for (let i = 0; i < 5; i++) {
    const wy = seaY + 8 + i * 9;
    for (let j = 0; j < 8; j++) {
      const wx = x + 8 + j * ((w - 16) / 7) + (i % 2) * 10;
      hline(wx, wy, 14, [140, 180, 210]);
    }
  }
  // boat, listing to one side
  const bx = x + w / 2 - 52, by = seaY - 8;
  tri(bx, by, bx + 104, by, bx + 88, by + 20, BROWN);
  rect(bx + 8, by + 20, 84, 4, [90, 60, 30]);
  vline(bx + 52, by - 26, 28, INK);
  tri(bx + 52, by - 26, bx + 52, by - 6, bx + 78, by - 6, WHITE);
  for (let i = 0; i < 4; i++) circle(bx + 18 + i * 22, by - 4, 4, [232, 196, 160]);
  // helicopter searchlight
  rect(x + 20, y + 12, 22, 10, INK);
  line(x + 31, y + 22, bx + 30, by - 2, [255, 250, 180]);
}

// 6. MARKETS — rising chart, oil barrel, gold bar.
function sceneMarkets(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [20, 30, 48]);
  for (let i = 0; i < 6; i++) hline(x + 6, y + 12 + i * 12, w - 12, [50, 62, 84]);
  // candlesticks
  const base = y + h - 22;
  const bars: Array<[number, number, RGB]> = [[0, 26, GREEN], [1, 40, GREEN], [2, 30, RED], [3, 52, GREEN], [4, 44, RED], [5, 64, GREEN], [6, 58, GREEN]];
  for (const [i, ht, c] of bars) {
    const bx = x + 14 + i * 16;
    rect(bx, base - ht, 10, ht, c);
    vline(bx + 5, base - ht - 6, ht + 12, c);
  }
  line(x + 10, base - 20, x + w - 16, base - 62, GOLD);
  line(x + w - 16, base - 62, x + w - 8, base - 62, GOLD);
  // oil barrel
  rect(x + w - 52, base - 34, 34, 34, INK);
  rect(x + w - 52, base - 34, 34, 4, [60, 60, 60]);
  rect(x + w - 52, base - 18, 34, 3, [60, 60, 60]);
  text(x + w - 46, base - 30, 1, 'OIL', WHITE);
  text(x + w - 96, y + 8, 1, '$95', GOLD);
}

// 7. KYIV — skyline, blast, blue-yellow flag, shield.
function sceneKyiv(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [60, 58, 78]);
  circle(x + w - 28, y + 20, 10, [220, 210, 180]);
  // skyline
  const heights = [34, 52, 44, 62, 40, 56, 36];
  for (let i = 0; i < 7; i++) {
    const bx = x + 8 + i * ((w - 16) / 7);
    rect(bx, y + h - 22 - heights[i]!, (w - 16) / 7 - 4, heights[i]!, [30, 32, 44]);
    for (let k = 0; k < 3; k++) rect(bx + 3 + (k % 2) * 8, y + h - 22 - heights[i]! + 8 + k * 12, 3, 4, GOLD);
  }
  rect(x, y + h - 22, w, 22, [40, 40, 52]);
  // blast
  const bx = x + w / 2, by = y + 26;
  for (let a = 0; a < 12; a++) {
    const t = (a * Math.PI) / 6;
    line(bx, by, Math.round(bx + 22 * Math.cos(t)), Math.round(by + 22 * Math.sin(t)), ORANGE);
  }
  circle(bx, by, 10, GOLD); circle(bx, by, 5, ORANGE);
  // Ukrainian flag
  vline(x + 14, y + 24, 30, INK);
  rect(x + 14, y + 24, 22, 7, BLUE); rect(x + 14, y + 31, 22, 7, GOLD);
}

// 8. GENEVA — chessboard, king and pawn, score.
function sceneChess(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [210, 190, 160]);
  const bs = Math.min(w - 70, h - 16);
  const bx = x + 10, by = y + 8;
  for (let r = 0; r < 8; r++)
    for (let c = 0; c < 8; c++)
      rect(bx + c * (bs / 8), by + r * (bs / 8), bs / 8 + 1, bs / 8 + 1, (r + c) % 2 ? INK : WHITE);
  box(bx, by, bs, bs, INK);
  // white king on a light square, black pawn
  const sq = bs / 8;
  king(bx + 3 * sq + sq / 2, by + 2 * sq + sq / 2, sq * 0.42, WHITE);
  pawn(bx + 5 * sq + sq / 2, by + 5 * sq + sq / 2, sq * 0.36, INK);
  text(x + w - 62, y + 14, 2, '4-2', RED);
  text(x + w - 62, y + 34, 1, 'LEAD', INK);
}
function king(cx: number, cy: number, r: number, c: RGB): void {
  circle(cx, cy, r, c);
  rect(cx - r, cy + r * 0.4, r * 2, r * 0.7, c);
  vline(cx, cy - r - 6, 7, c); hline(cx - 4, cy - r - 4, 9, c);
}
function pawn(cx: number, cy: number, r: number, c: RGB): void {
  circle(cx, cy - r * 0.4, r * 0.8, c);
  tri(cx - r, cy + r, cx + r, cy + r, cx, cy - r * 0.2, c);
}

// 9. SYRIA — flag, handshake, reopened embassy door.
function sceneSyria(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [240, 225, 195]);
  // embassy building with open door
  rect(x + 12, y + 26, w - 24, h - 52, [210, 190, 150]);
  tri(x + 8, y + 26, x + w - 8, y + 26, x + w / 2, y + 8, BROWN);
  rect(x + w / 2 - 16, y + h - 52, 32, 26, [90, 60, 30]);
  rect(x + w / 2 - 10, y + h - 46, 20, 20, GOLD);
  for (let i = 0; i < 4; i++) rect(x + 22 + i * ((w - 60) / 3), y + 40, 8, h - 66, [250, 240, 210]);
  // Syrian flag (red-white-black, two green stars)
  vline(x + w - 40, y + 12, 26, INK);
  rect(x + w - 40, y + 12, 26, 6, RED); rect(x + w - 40, y + 18, 26, 6, WHITE); rect(x + w - 40, y + 24, 26, 6, INK);
  circle(x + w - 33, y + 21, 2, GREEN); circle(x + w - 23, y + 21, 2, GREEN);
  // handshake figures at the door
  person(x + w / 2 - 34, y + h - 40, 22, NAVY);
  person(x + w / 2 + 12, y + h - 40, 22, GREEN);
  line(x + w / 2 - 12, y + h - 26, x + w / 2 + 10, y + h - 26, [230, 200, 170]);
}

// 10. LEBANON / GAZA — UN blue, dove, hospital cross.
function sceneUN(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [170, 195, 225]);
  // UN-style emblem: globe circle with latitude lines
  const cx = x + 34, cy = y + h / 2 - 4;
  circle(cx, cy, 24, [40, 90, 160]);
  ring(cx, cy, 24, WHITE);
  for (let i = -2; i <= 2; i++) hline(cx - 22, cy + i * 8, 44, WHITE);
  vline(cx, cy - 24, 48, WHITE);
  // olive branches
  line(cx - 28, cy + 18, cx - 14, cy + 30, GREEN);
  line(cx + 28, cy + 18, cx + 14, cy + 30, GREEN);
  // dove
  const dx = x + w - 52, dy = y + 22;
  circle(dx, dy, 10, WHITE);
  tri(dx - 8, dy + 4, dx + 16, dy + 8, dx + 2, dy + 16, WHITE);
  tri(dx + 8, dy - 6, dx + 26, dy - 2, dx + 10, dy + 6, WHITE);
  circle(dx + 4, dy - 2, 2, INK);
  // hospital cross (Gaza children evacuated for care)
  rect(x + w - 44, y + h - 34, 30, 30, WHITE);
  rect(x + w - 35, y + h - 30, 12, 22, RED);
  rect(x + w - 40, y + h - 25, 22, 12, RED);
}

// 11. BANGKOK — skyline under a clear sun, leaf for clean air.
function sceneBangkok(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [150, 200, 235]);
  circle(x + w - 30, y + 20, 14, GOLD);
  for (let a = 0; a < 8; a++) {
    const t = (a * Math.PI) / 4;
    line(x + w - 30, y + 20, Math.round(x + w - 30 + 22 * Math.cos(t)), Math.round(y + 20 + 22 * Math.sin(t)), GOLD);
  }
  const heights = [30, 46, 38, 54, 34];
  for (let i = 0; i < 5; i++) {
    const bx = x + 8 + i * ((w - 16) / 5);
    rect(bx, y + h - 18 - heights[i]!, (w - 16) / 5 - 4, heights[i]!, [90, 120, 150]);
  }
  rect(x, y + h - 18, w, 18, [110, 170, 110]);
  // temple spire
  tri(x + w / 2 - 12, y + h - 18, x + w / 2 + 12, y + h - 18, x + w / 2, y + h - 62, GOLD);
  // green leaf
  const lx = x + 22, ly = y + h - 44;
  circle(lx, ly, 10, GREEN);
  line(lx - 8, ly + 8, lx + 8, ly - 8, [30, 80, 40]);
}

// 12. SPORT — football and cricket bat with stumps.
function sceneSport(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [40, 110, 60]);
  for (let i = 0; i < 8; i++) hline(x, y + 10 + i * 10, w, [46, 120, 68]);
  // football
  const cx = x + 44, cy = y + h / 2;
  circle(cx, cy, 26, WHITE);
  circle(cx, cy, 8, INK);
  for (let a = 0; a < 5; a++) {
    const t = (a * Math.PI * 2) / 5 - Math.PI / 2;
    circle(Math.round(cx + 17 * Math.cos(t)), Math.round(cy + 17 * Math.sin(t)), 3, INK);
  }
  // cricket bat + stumps
  const bx = x + w - 58;
  rect(bx, y + 14, 10, 34, [210, 180, 130]);
  rect(bx + 3, y + 48, 4, 22, BROWN);
  for (let i = 0; i < 3; i++) vline(bx + 24 + i * 7, y + h - 34, 30, GOLD);
  hline(bx + 24, y + h - 36, 20, GOLD);
  circle(bx + 12, y + h - 44, 5, RED);
}

// 13. WORD OF THE YEAR — open book, the word itself.
function sceneWord(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [245, 235, 210]);
  // open book
  const cx = x + w / 2, by = y + 18;
  rect(cx - 52, by, 50, 34, WHITE); rect(cx + 2, by, 50, 34, WHITE);
  box(cx - 52, by, 50, 34, INK); box(cx + 2, by, 50, 34, INK);
  for (let i = 0; i < 3; i++) {
    hline(cx - 46, by + 8 + i * 8, 38, INK_SOFT);
    hline(cx + 8, by + 8 + i * 8, 38, INK_SOFT);
  }
  rect(cx - 52, by + 34, 104, 5, RED);
  // the word, big
  textC(cx, by + 48, 2, 'SLOPAGANDA', RED);
  textC(cx, by + 66, 1, 'OXFORD WORD OF THE YEAR', INK);
}

// ---- layout ----------------------------------------------------------------
/** Fill a polygon (even-odd scanline). */
function polyFill(pts: Array<[number, number]>, c: RGB): void {
  let minY = Infinity, maxY = -Infinity;
  for (const [, y] of pts) { minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  for (let y = Math.ceil(minY); y <= Math.floor(maxY); y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [x0, y0] = pts[i]!, [x1, y1] = pts[(i + 1) % pts.length]!;
      if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) xs.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2)
      for (let x = Math.ceil(xs[i]!); x <= Math.floor(xs[i + 1]!); x++) set(x, y, c);
  }
}

type SceneFn = (x: number, y: number, w: number, h: number) => void;

/** One story panel: accent bar, drawn scene, headline, summary, source tag. */
function panel(x: number, y: number, w: number, h: number, accent: RGB, scene: SceneFn,
  sceneH: number, headline: string, summary: string, source: string, mini: boolean): void {
  rect(x, y, w, h, PAPER2);
  box(x, y, w, h, LINE);
  rect(x + 1, y + 1, w - 2, 4, accent);
  scene(x + 1, y + 5, w - 2, sceneH);
  const sc = mini ? 1 : 2;
  const maxH = Math.floor((w - 16) / (6 * sc));
  const maxS = Math.floor((w - 16) / 6);
  let hy = y + 5 + sceneH + 6;
  hy = textBlock(x + 8, hy, sc, headline, maxH, INK, 7 * sc + 2);
  hy = textBlock(x + 8, hy + 2, 1, summary, maxS, INK_SOFT, 9);
  text(x + 8, y + h - 13, 1, source, accent);
}

// ---- masthead ---------------------------------------------------------------
function masthead(): void {
  hline(16, 8, 992, INK);
  textC(512, 16, 4, 'THE WORLD IN ONE DAY', INK);
  textC(512, 52, 2, 'THURSDAY 3 DECEMBER 2026', RED);
  textC(512, 72, 1, "ONE DAY'S NEWS, IN ONE PICTURE  •  44 STORIES  •  11 REGIONS  •  13 SCENES", INK_SOFT);
  hline(16, 88, 992, INK);
  hline(16, 91, 992, INK);
}

// ---- region grid -------------------------------------------------------------
const REGIONS: Array<[string, RGB, string[]]> = [
  ['NORTH AMERICA', RED, [
    'SUPREME COURT SPLIT ON ASSAULT-WEAPONS BAN (AP)',
    'NVIDIA CEO GRILLED OVER CHIPS ON THE HILL (REUTERS)',
    'NEW JERSEY MAN KILLS 2 CHILDREN, AN OFFICER (AP)',
    'HAITI OPENS NEW HOSPITAL IN WIN OVER GANGS (AP)',
    'US STRIKE KILLS 6 ON SUSPECTED DRUG BOAT (AP)',
  ]],
  ['SOUTH AMERICA', ORANGE, [
    'MEXICO LAWMAKERS CAMP IN ELECTORAL OFFICE (AP)',
    'VENEZUELANS PROTEST COURT NOMINATIONS (AFP)',
    'SHOOTING IN GUATEMALA CAPITAL KILLS 7 (AP)',
    'PARAGUAY EX-FIRST LADY CHARGED IN BANK CASE (AP)',
  ]],
  ['SPORT', GREEN, [
    "MESSI'S MIAMI KNOCKED OUT OF MLS PLAYOFFS (JAGRAN)",
    'AUSTRALIA BEAT ENGLAND BY 33 RUNS IN T20 (TIMES NOW)',
  ]],
  ['EUROPE', BLUE, [
    'GERMANY PLANS 6.7BN EURO SPACE DEFENCE (REUTERS)',
    'ISRAEL DEMOLISHES 6 SETTLER OUTPOSTS (REUTERS)',
    'UK ARRESTS 2 OVER SUSPECTED IRAN SPYING (AP)',
    'NORWAY TO AXE NOBEL PEACE PRIZE CHIEF (AP)',
    'EU NAVY BOARDS SHIP IN SHADOW-FLEET SWEEP (REUTERS)',
  ]],
  ['MIDDLE EAST', PURPLE, [
    'UAE QUITS US-LED SUDAN PEACE GROUP (REUTERS)',
    'SENEGAL ASKS TIKTOK TO HIDE MIGRANT BOATS (REUTERS)',
    'RUSSIA SUMMONS ENVOYS OVER LIBYA ATTACK (REUTERS)',
  ]],
  ['AFRICA', BROWN, [
    'KENYA STARTS COMMERCIAL OIL IN TURKANA (KENYA NEWS)',
    'NIGERIA FLAMINGOS WIN CAF YOUTH AWARD (NIGERIA NEWS)',
    'UGANDA MUSIC ICON JOSE CHAMELEONE DIES (AP)',
    'TUNISIA SIGNS 100MW SOLAR PLANT DEAL (TUNISIA NEWS)',
  ]],
  ['SOUTH ASIA', TEAL, [
    'INDIA 700MW REACTOR GOES CRITICAL (JAGRAN)',
    'INDIA GDP GROWS 7.9% IN JUL-SEP QUARTER (JAGRAN)',
  ]],
  ['EAST ASIA', NAVY2, [
    'EVA AIR RESTORES TAIPEI-NEW DELHI FLIGHTS (JAGRAN)',
    'JAPAN, US TO TALK AS YEN HITS 160.6 (BLOOMBERG)',
  ]],
  ['SOUTHEAST ASIA', GOLD, [
    'PH VP ASKS COURT TO HALT TRIAL (MANILA TIMES)',
  ]],
  ['OCEANIA', TEAL, [
    'SOLOMON ISLANDS PLANS FREE EDUCATION (SCOOP)',
  ]],
  ['GLOBAL', INK, [
    'UN LAUNCHES STRATEGIC FORESIGHT HUB (UN)',
    'TRIBUTES POUR IN FOR BUFFETT, 96 (D. 1 DEC) (REUTERS)',
    'TRIBUTES CONTINUE FOR CAINE, 93 (D. 1 DEC) (CNN)',
  ]],
];

function regionGrid(): void {
  text(16, 722, 1, 'MORE OF THE DAY', RED);
  hline(16, 736, 992, LINE);
  const cols: Array<Array<[string, RGB, string[]]>> = [
    [REGIONS[0]!, REGIONS[1]!, REGIONS[2]!],
    [REGIONS[3]!, REGIONS[4]!, REGIONS[5]!],
    [REGIONS[6]!, REGIONS[7]!, REGIONS[8]!, REGIONS[9]!, REGIONS[10]!],
  ];
  for (let ci = 0; ci < 3; ci++) {
    const cx = 16 + ci * 335;
    let y = 744;
    for (const [name, color, stories] of cols[ci]!) {
      text(cx, y, 1, name, color);
      y += 10;
      for (const s of stories) { text(cx, y, 1, '• ' + s, INK); y += 9; }
      y += 3;
    }
  }
}

// ---- world map ---------------------------------------------------------------
const CONTINENTS: Array<Array<[number, number]>> = [
  [[-168, 66], [-140, 70], [-120, 72], [-95, 80], [-75, 73], [-55, 60], [-60, 47], [-75, 38], [-82, 30], [-97, 26], [-105, 20], [-115, 28], [-125, 40], [-125, 49], [-150, 60]],
  [[-80, 10], [-60, 5], [-50, 0], [-35, -8], [-40, -20], [-48, -28], [-58, -35], [-65, -41], [-70, -52], [-73, -37], [-80, -18]],
  [[-17, 15], [-10, 30], [0, 36], [10, 37], [20, 32], [32, 31], [35, 28], [43, 12], [51, 11], [48, 0], [40, -10], [35, -25], [28, -33], [18, -35], [12, -18], [9, 4], [-8, 5]],
  [[-10, 36], [0, 40], [-5, 44], [0, 48], [5, 55], [10, 58], [20, 60], [30, 70], [50, 70], [70, 72], [100, 76], [130, 72], [160, 70], [178, 66], [170, 60], [160, 55], [140, 40], [130, 35], [120, 30], [105, 10], [100, 5], [90, 20], [75, 10], [60, 25], [50, 30], [40, 36], [30, 36], [20, 40], [10, 36]],
  [[113, -22], [125, -12], [142, -11], [150, -22], [153, -27], [150, -37], [140, -38], [130, -32], [120, -34]],
];
const DOTS: Array<[number, number]> = [
  [116, 40], [-77, 39], [77, 28], [30, 50], [-122, 37], [-16, 21],
  [6, 46], [36, 33], [100, 14], [-0.1, 51], [10, 34], [160, -9],
];
function worldMap(mx: number, my: number, mw: number, mh: number): void {
  rect(mx, my, mw, mh, [214, 228, 238]);
  box(mx, my, mw, mh, LINE);
  const X = (lon: number): number => mx + Math.round(((lon + 170) / 360) * mw);
  const Y = (lat: number): number => my + Math.round(((75 - lat) / 130) * mh);
  for (const cont of CONTINENTS)
    polyFill(cont.map(([lo, la]) => [X(lo), Y(la)] as [number, number]), [96, 130, 96]);
  for (const [lo, la] of DOTS) { circle(X(lo), Y(la), 4, RED); ring(X(lo), Y(la), 4, WHITE); }
}

// ---- UTC timeline --------------------------------------------------------------
const TIMELINE: Array<[string, string]> = [
  ['~00:30', 'ASIA STOCKS UP; OIL NEAR $95'],
  ['~03', 'INDIA PASSES PARLIAMENT BILLS'],
  ['~06', 'XI MEETS KIM IN BEIJING'],
  ['~09', 'UN LEBANON WAR-CRIMES REPORT'],
  ['~14', 'SENATE PASSES EPSTEIN BILL'],
  ['~18', 'CALIFORNIA STORM FLOODS'],
];
function timeline(tx: number, ty: number, tw: number): void {
  text(tx, ty, 1, 'THE DAY IN UTC', RED);
  let y = ty + 12;
  for (const [t, s] of TIMELINE) {
    text(tx, y, 1, t + ' UTC', RED);
    text(tx + 62, y, 1, s, INK);
    y += 10;
  }
}

// ---- audit footer --------------------------------------------------------------
function audit(ax: number, ay: number, aw: number): void {
  text(ax, ay, 1, 'AUDIT', RED);
  let y = ay + 12;
  y = textBlock(ax, y, 1, 'DATE CHECK: THU 3 DEC 2026. EVERY STORY HAPPENED OR WAS FIRST REPORTED 3 DEC 2026 IN SOME TIME ZONE.', 52, INK, 9);
  y = textBlock(ax, y + 2, 1, 'DEATHS DATED 1 DEC (BUFFETT, CAINE) APPEAR ONLY AS TRIBUTES REPORTED 3 DEC.', 52, INK, 9);
  y = textBlock(ax, y + 2, 1, 'TWO-OUTLET CHECKS: KIM-XI AP+REUTERS; EPSTEIN AP+REUTERS; BOAT DPA+AFP; BUFFETT BERKSHIRE+REUTERS; CAINE CNN+LE MONDE.', 52, INK, 9);
  y = textBlock(ax, y + 2, 1, '44 STORIES - 11 REGIONS - 13 SCENES. TIMES ~ APPROXIMATE, AS REPORTED.', 52, INK, 9);
  textBlock(ax, y + 2, 1, 'SOURCES: AP, REUTERS, AFP, BLOOMBERG, TOI, LE MONDE, UN, OUP.', 52, INK, 9);
}

// ---- main -----------------------------------------------------------------------
function main(): void {
  fill(PAPER);
  masthead();

  // Row A — three leads
  panel(16, 100, 322, 188, RED, sceneBeijing, 104, 'XI MEETS KIM IN BEIJING',
    "FIRST STATE VISIT IN 15 YEARS; TIES TO DEEPEN", 'AP · REUTERS', false);
  panel(351, 100, 322, 188, NAVY2, sceneCapitol, 104, 'SENATE VOTES TO OPEN EPSTEIN FILES',
    'BILL LETS STATES AND VICTIMS SUE FOR THE FILES', 'AP', false);
  panel(686, 100, 322, 188, TEAL, sceneStorm, 104, 'STORM DROWNS SOUTHERN CALIFORNIA',
    'EXTREME RAIN BRINGS FLOODS AND MUDSLIDES', 'AP', false);

  // Row B
  panel(16, 296, 322, 156, ORANGE, sceneDelhi, 76, 'INDIA VOTES TO EXPAND PARLIAMENT',
    "LOK SABHA PASSES DELIMITATION AND WOMEN'S QUOTA BILLS", 'AFP · TOI', false);
  panel(351, 296, 322, 156, BLUE, sceneBoat, 76, '224 DEAD AS MIGRANT BOAT SINKS',
    'BOAT CAPSIZES OFF MAURITANIA; TOLL REPORTED 3 DEC', 'DPA · AFP', false);
  panel(686, 296, 322, 156, GOLD, sceneMarkets, 76, 'OIL NEARS $95; STOCKS STEADY',
    'ASIA UP; SALESFORCE -11% AFTER WEAK FORECAST', 'BLOOMBERG', false);

  // Row C
  panel(16, 460, 322, 136, NAVY2, sceneKyiv, 60, 'KYIV HIT; PATRIOTS AWAIT US SIGN-OFF',
    'RUSSIAN STRIKE KILLS 5; 60 INTERCEPTORS PENDING', 'REUTERS', false);
  panel(351, 460, 322, 136, PURPLE, sceneChess, 60, 'SINDAROV LEADS GUKESH 4-2',
    'CHALLENGER WINS TWO STRAIGHT IN GENEVA', 'TOI · ANI', false);
  panel(686, 460, 322, 136, GREEN, sceneSyria, 60, 'TRUMP CLEARS US AID TO SYRIA',
    'EMBASSY IN ANKARA REOPENS AFTER 14 YEARS', 'AP · ANADOLU', false);

  // Row D — four minis
  panel(16, 604, 241, 108, BLUE, sceneUN, 48, 'UN: WAR CRIMES IN LEBANON WAR',
    'EU TO EVACUATE GAZA CHILDREN', 'UN · REUTERS', true);
  panel(266, 604, 241, 108, GREEN, sceneBangkok, 48, 'THAILAND PASSES CLEAN AIR BILL',
    "UN HAILS 'MILESTONE' FOR REGION", 'UN', true);
  panel(516, 604, 241, 108, ORANGE, sceneSport, 48, "MESSI'S MIAMI KNOCKED OUT",
    'AUSTRALIA BEAT ENGLAND BY 33 RUNS', 'TIMES NOW', true);
  panel(766, 604, 241, 108, RED, sceneWord, 48, "OXFORD'S WORD OF THE YEAR",
    "'SLOPAGANDA' WINS FOR 2026", 'OUP', true);

  regionGrid();

  // Bottom strip: map, UTC timeline, audit
  hline(16, 896, 992, LINE);
  text(16, 904, 1, 'WHERE THE DAY HAPPENED', RED);
  worldMap(16, 918, 336, 98);
  timeline(364, 904, 316);
  audit(692, 904, 316);

  const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  mkdirSync(out, { recursive: true });
  const png = encodePNG();
  writeFileSync(join(out, 'entry.png'), png);
  // Self-check: PNG signature, IHDR size, byte cap.
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => png[i] === v);
  const w = png.readUInt32BE(16), h = png.readUInt32BE(20);
  console.log(`entry.png: ${png.length} bytes, ${w}x${h}, signature ${sig ? 'ok' : 'BAD'}`);
  if (png.length > 1048576) console.error('picture cap: over 1 MiB');
  if (w !== 1024 || h !== 1024) console.error('picture cap: not 1024x1024');
}

main();
