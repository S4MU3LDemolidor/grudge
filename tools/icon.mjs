#!/usr/bin/env node
// The desktop app's icons, drawn from the game's own hero sprite and THE LOBBY's colours (read from index.html, so
// they follow any change to the sprite): the hero with his scowl and half a scarf, standing on the ground, sun behind.
//
//   node tools/icon.mjs      writes desktop/icon.png (square, Windows) and desktop/icon-mac.png (macOS's rounded tile)
import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync, crc32 } from "node:zlib";
import vm from "node:vm";
import { loadGame } from "./harness.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const { ctx } = loadGame();
const run = (code) => vm.runInContext(code, ctx);
const HERO = run("HERO.idle0"), [bg, deco, ink, hero, glow] = run("PHASES[0].pal"), SCARF = run("SCARF");
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * k));

// The picture, as a 16x16 grid of big pixels
const N = 16, art = Array.from({ length: N }, () => Array(N).fill(rgb(bg)));
const put = (x, y, c) => { if (x >= 0 && x < N && y >= 0 && y < N) art[y][x] = c; };
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if ((x - 13) ** 2 + (y - 2.5) ** 2 <= 4.5) put(x, y, rgb(deco));   // the sun, in the corner
for (let y = 12; y < N; y++) for (let x = 0; x < N; x++) put(x, y, y === 12 ? mix(ink, glow, 0.34) : rgb(ink));          // ground, lit edge
put(3, 14, mix(ink, bg, 0.2)); put(11, 13, mix(ink, bg, 0.2)); put(7, 15, mix(ink, bg, 0.2));                         // a little texture
const HX = 4, HY = 4;                                                                                                // the hero, feet on the ground
HERO.forEach((row, y) => [...row].forEach((ch, x) => {
  if (ch === "1") put(HX + x, HY + y, rgb(hero));
  else if (ch === "2") put(HX + x, HY + y, rgb(bg));
  else if (ch === "7") put(HX + x, HY + y, rgb(SCARF));
}));
for (const [x, y] of [[3, 9], [2, 9], [1, 10]]) put(x, y, rgb(SCARF));                                               // the scarf's tail, in the wind

// Paint the grid into a size x size image, cell px each, offset off; mask(x, y) gives each pixel's opacity (0-1)
function paint(size, cell, off, mask = () => 1) {
  const px = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const a = mask(x, y), gx = Math.floor((x - off) / cell), gy = Math.floor((y - off) / cell);
    const c = art[Math.min(N - 1, Math.max(0, gy))][Math.min(N - 1, Math.max(0, gx))], i = (y * size + x) * 4;
    px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = Math.round(a * 255);
  }
  return px;
}
// macOS's icon tile: an 824 px rounded square in a 1024 canvas (Apple's grid), its corners smoothed
function roundedMask(size, inset, radius) {
  const lo = inset, hi = size - inset;
  const inside = (x, y) => {
    if (x < lo || x >= hi || y < lo || y >= hi) return false;
    const cx = Math.min(Math.max(x, lo + radius), hi - radius), cy = Math.min(Math.max(y, lo + radius), hi - radius);
    return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2;
  };
  return (x, y) => { let n = 0; for (let s = 0; s < 16; s++) n += inside(x + ((s % 4) + 0.5) / 4, y + ((s >> 2) + 0.5) / 4); return n / 16; };
}

function png(size, rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) Buffer.from(rgba.buffer, y * size * 4, size * 4).copy(raw, y * (size * 4 + 1) + 1);
  const chunk = (type, data) => {
    const b = Buffer.alloc(12 + data.length);
    b.writeUInt32BE(data.length, 0); b.write(type, 4, "ascii"); data.copy(b, 8);
    b.writeUInt32BE(crc32(b.subarray(4, 8 + data.length)), 8 + data.length);
    return b;
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

writeFileSync(join(ROOT, "desktop", "icon.png"), png(1024, paint(1024, 64, 0)));
writeFileSync(join(ROOT, "desktop", "icon-mac.png"), png(1024, paint(1024, 52, 96, roundedMask(1024, 100, 185))));
console.log("desktop/icon.png, desktop/icon-mac.png");
