// Generates public/assets/icon-{16,32,64,80,128}.png with no dependencies.
// Design: rounded square in the accent colour with a light "side panel" stripe on the right.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "assets");
mkdirSync(out, { recursive: true });

const ACCENT = [59, 91, 219];
const PANEL = [235, 239, 255];

function pixel(x, y, n) {
  const r = n * 0.2; // corner radius
  const cx = Math.min(Math.max(x + 0.5, r), n - r);
  const cy = Math.min(Math.max(y + 0.5, r), n - r);
  const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
  const alpha = Math.max(0, Math.min(1, r - d + 0.5));
  if (alpha === 0) return [0, 0, 0, 0];
  const m = n * 0.18;
  const inPanel = x >= n * 0.58 && x < n - m && y >= m && y < n - m;
  const inLine =
    x >= m && x < n * 0.48 && [0.32, 0.48, 0.64].some((f) => Math.abs(y - n * f) < n * 0.045);
  const rgb = inPanel || inLine ? PANEL : ACCENT;
  return [...rgb, Math.round(alpha * 255)];
}

function crc32(buf) {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function png(n) {
  const raw = Buffer.alloc(n * (n * 4 + 1));
  for (let y = 0; y < n; y++) {
    raw[y * (n * 4 + 1)] = 0;
    for (let x = 0; x < n; x++) {
      Buffer.from(pixel(x, y, n)).copy(raw, y * (n * 4 + 1) + 1 + x * 4);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(n, 0);
  ihdr.writeUInt32BE(n, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

for (const n of [16, 32, 64, 80, 128]) {
  writeFileSync(join(out, `icon-${n}.png`), png(n));
}
console.log(`icons written to ${out}`);
