// Erzeugt PNG-Icons (Bierkrug) ohne Abhängigkeiten. Aufruf: node tools/make-icons.mjs
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../icons');

const sdRR = (x, y, x0, y0, x1, y1, r) => { const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hx = (x1 - x0) / 2 - r, hy = (y1 - y0) / 2 - r; const dx = Math.abs(x - cx) - hx, dy = Math.abs(y - cy) - hy; return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r; };
const sdC = (x, y, cx, cy, r) => Math.hypot(x - cx, y - cy) - r;
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

function pixel(x, y, scale, fullBleed) {
  // Kunstwerk um die Mitte skalieren (maskable braucht Sicherheitsrand)
  const ax = (x - 0.5) / scale + 0.5, ay = (y - 0.5) / scale + 0.5;
  let col = null;
  const bg = mix([58, 29, 107], [20, 9, 31], Math.min(1, Math.hypot(x - 0.5, y - 0.2) * 1.2));
  if (fullBleed || sdRR(x, y, 0, 0, 1, 1, 0.22) < 0) col = bg;
  const put = (c, d) => { if (d < 0) col = c; };
  // Henkel (Ring)
  { const d = sdC(ax, ay, 0.69, 0.57, 0.13); const di = sdC(ax, ay, 0.69, 0.57, 0.075); if (d < 0 && di > 0 && ax > 0.62) col = [226, 150, 30]; }
  // Krug
  put(mix([255, 196, 70], [240, 140, 20], (ax - 0.26) / 0.4), sdRR(ax, ay, 0.26, 0.36, 0.66, 0.82, 0.05));
  // Glanzstreifen
  for (const sx of [0.33, 0.43, 0.53]) put([255, 222, 130], sdRR(ax, ay, sx, 0.42, sx + 0.035, 0.76, 0.017));
  // Schaum
  for (const [cx, cy, r] of [[0.31, 0.37, 0.075], [0.41, 0.31, 0.09], [0.53, 0.3, 0.095], [0.62, 0.36, 0.075], [0.47, 0.37, 0.08]]) put([255, 248, 230], sdC(ax, ay, cx, cy, r));
  return col;
}
function png(size, scale, fullBleed) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const SS = 3;
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
        const c = pixel((x + (sx + 0.5) / SS) / size, (y + (sy + 0.5) / SS) / size, scale, fullBleed);
        if (c) { r += c[0]; g += c[1]; b += c[2]; a++; }
      }
      const o = y * (size * 4 + 1) + 1 + x * 4;
      const n = SS * SS;
      raw[o] = a ? r / a : 0; raw[o + 1] = a ? g / a : 0; raw[o + 2] = a ? b / a : 0; raw[o + 3] = Math.round((255 * a) / n);
    }
  }
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf) => { let c = 0xffffffff; for (const v of buf) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'icon-192.png'), png(192, 1, false));
fs.writeFileSync(path.join(out, 'icon-512.png'), png(512, 1, false));
fs.writeFileSync(path.join(out, 'icon-maskable-512.png'), png(512, 0.72, true));
fs.writeFileSync(path.join(out, 'apple-touch-icon.png'), png(180, 0.86, true)); // iOS rundet selbst ab
console.log('Icons geschrieben');
