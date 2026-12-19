// Draws Gumi's brand images (the jelly-drop blob from src/ui/GummyBlob.tsx) as PNG files.
// Run with `node scripts/generate-brand-assets.mjs`; the output is committed, so the build never needs it.
// Own rasterizer + PNG encoder on purpose: no image dependency for a handful of flat shapes.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const ROOT = new URL('..', import.meta.url).pathname;
// Same values as src/design/tokens.ts (light palette).
const C = {
  canvas: [0xf5, 0xf1, 0xff],
  raspberry: [0xc2, 0x18, 0x5b],
  ink: [0x24, 0x1a, 0x4d],
  white: [0xff, 0xff, 0xff],
  mint: [0x5f, 0xe3, 0xc0],
  lemon: [0xff, 0xd3, 0x6b],
  orange: [0xff, 0xaa, 0x6b],
  sunken: [0xed, 0xe7, 0xff],
};

const SUBSAMPLES = 4;

/** Is (x, y) inside a rounded rect with one radius per corner? Centered at the origin. */
function inBlob(x, y, w, h, [tl, tr, br, bl]) {
  const px = Math.abs(x) - w / 2;
  const py = Math.abs(y) - h / 2;
  if (px > 0 || py > 0) return false;
  const r = x < 0 ? (y < 0 ? tl : bl) : y < 0 ? tr : br;
  const cx = px + r;
  const cy = py + r;
  return cx <= 0 || cy <= 0 || cx * cx + cy * cy <= r * r;
}

/** The brand blob: GummyBlob's proportions, rotated -6deg. `size` is its width. */
function blobShape(cx, cy, size, color) {
  const w = size;
  const h = size * 0.72;
  const radii = [size * 0.5, size * 0.42, size * 0.55, size * 0.32].map((r) => Math.min(r, h / 2));
  const angle = (-6 * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const local = (x, y) => {
    const dx = x - cx;
    const dy = y - cy;
    return [dx * cos + dy * sin, -dx * sin + dy * cos];
  };
  return { color, test: (x, y) => inBlob(...local(x, y), w, h, radii), local, w, h };
}

function disc(cx, cy, r, color) {
  return { color, test: (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r };
}

/** A smile: the lower arc of a ring, with round ends. */
function smile(cx, cy, radius, thickness, color) {
  const half = thickness / 2;
  const ends = [-0.62, 0.62].map((a) => [cx + radius * Math.sin(a), cy + radius * Math.cos(a)]);
  return {
    color,
    test: (x, y) => {
      const d = Math.hypot(x - cx, y - cy);
      const onArc = Math.abs(d - radius) <= half && Math.abs(Math.atan2(x - cx, y - cy)) <= 0.62;
      return onArc || ends.some(([ex, ey]) => (x - ex) ** 2 + (y - ey) ** 2 <= half * half);
    },
  };
}

/** The blob with its face: the mascot. Shapes are drawn back to front. */
function mascot(cx, cy, size, { body = C.raspberry, face = C.white } = {}) {
  const blob = blobShape(cx, cy, size, body);
  const at = (u, v) => {
    // Face positions are given in blob units, then rotated with the blob.
    const angle = (-6 * Math.PI) / 180;
    const x = u * size;
    const y = v * size;
    return [
      cx + x * Math.cos(angle) - y * Math.sin(angle),
      cy + x * Math.sin(angle) + y * Math.cos(angle),
    ];
  };
  const [lx, ly] = at(-0.16, -0.04);
  const [rx, ry] = at(0.16, -0.04);
  const [sx, sy] = at(0, 0.02);
  return [
    blob,
    disc(lx, ly, size * 0.045, face),
    disc(rx, ry, size * 0.045, face),
    smile(sx, sy, size * 0.12, size * 0.035, face),
  ];
}

/** Rasterizes shapes (back to front) over a background; background `null` stays transparent. */
function render(width, height, background, shapes) {
  const data = Buffer.alloc(width * height * 4);
  const n = SUBSAMPLES;
  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < n; sy++) {
        for (let sx = 0; sx < n; sx++) {
          const x = px + (sx + 0.5) / n;
          const y = py + (sy + 0.5) / n;
          let color = background;
          for (const shape of shapes) if (shape.test(x, y)) color = shape.color;
          if (!color) continue;
          r += color[0];
          g += color[1];
          b += color[2];
          a += 1;
        }
      }
      const i = (py * width + px) * 4;
      if (a === 0) continue;
      data[i] = Math.round(r / a);
      data[i + 1] = Math.round(g / a);
      data[i + 2] = Math.round(b / a);
      data[i + 3] = Math.round((255 * a) / (n * n));
    }
  }
  return encodePng(width, height, data);
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, body) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(body.length, 0);
  head.write(type, 4, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), body])), 0);
  return Buffer.concat([head, body, crc]);
}

function encodePng(width, height, rgba) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8); // 8-bit RGBA
  const rows = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    rgba.copy(rows, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** A square icon: the mascot centered, at `scale` of the canvas width. */
function squareIcon(px, scale, background) {
  return render(px, px, background, mascot(px / 2, px / 2, px * scale));
}

function ogImage() {
  const w = 1200;
  const h = 630;
  const shapes = [
    blobShape(930, 120, 260, C.lemon),
    blobShape(1040, 500, 300, C.mint),
    blobShape(760, 540, 170, C.orange),
    ...mascot(430, 330, 620),
  ];
  return render(w, h, C.canvas, shapes);
}

/** A .ico that wraps one PNG (supported since Vista): for browsers that still ask for /favicon.ico. */
function icoFromPng(png, px) {
  const header = Buffer.alloc(22);
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(1, 4); // one image
  header[6] = px;
  header[7] = px;
  header.writeUInt16LE(1, 10); // color planes
  header.writeUInt16LE(32, 12); // bits per pixel
  header.writeUInt32LE(png.length, 14); // image size
  header.writeUInt32LE(22, 18); // image offset
  return Buffer.concat([header, png]);
}

const favicon32 = squareIcon(32, 0.94, null);
const files = {
  'public/favicon-32.png': favicon32,
  'public/favicon.ico': icoFromPng(favicon32, 32),
  'public/apple-touch-icon.png': squareIcon(180, 0.68, C.canvas),
  'public/icon-192.png': squareIcon(192, 0.68, C.canvas),
  'public/icon-512.png': squareIcon(512, 0.68, C.canvas),
  // Maskable: the launcher crops to a circle, so the art stays inside the central 60%.
  'public/icon-maskable-512.png': squareIcon(512, 0.56, C.canvas),
  'public/og-image.png': ogImage(),
  'assets/icon.png': squareIcon(1024, 0.68, C.canvas),
  'assets/adaptive-icon.png': squareIcon(1024, 0.56, null),
  'assets/splash.png': squareIcon(1024, 0.5, null),
};

for (const [path, png] of Object.entries(files)) {
  const full = join(ROOT, path);
  mkdirSync(join(full, '..'), { recursive: true });
  writeFileSync(full, png);
  console.log(`${path}  ${(png.length / 1024).toFixed(1)} KB`);
}
