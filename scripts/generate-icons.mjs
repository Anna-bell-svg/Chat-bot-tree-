import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// Smooth signed distance helpers in normalized [0..1] icon coords
function roundedRectAlpha(x, y, radius) {
  const cx = Math.abs(x - 0.5) - (0.5 - radius);
  const cy = Math.abs(y - 0.5) - (0.5 - radius);
  const outside = Math.hypot(Math.max(cx, 0), Math.max(cy, 0));
  const inside = Math.min(Math.max(cx, cy), 0);
  return outside + inside - radius;
}

// Exact cubic bezier leaf matching NavShell: M5 19 c2-7 6-12 14-14 c-1 8-6 13-14 14 Z
function sampleCubic(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  return [
    mt * mt * mt * p0[0] +
      3 * mt * mt * t * p1[0] +
      3 * mt * t * t * p2[0] +
      t * t * t * p3[0],
    mt * mt * mt * p0[1] +
      3 * mt * mt * t * p1[1] +
      3 * mt * t * t * p2[1] +
      t * t * t * p3[1],
  ];
}

function buildPolylineSamples(steps = 120) {
  const upper = [];
  const lower = [];
  const vein = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    upper.push(sampleCubic([5, 19], [7, 12], [11, 7], [19, 5], t));
    lower.push(sampleCubic([19, 5], [18, 13], [13, 18], [5, 19], t));
    vein.push(sampleCubic([5, 19], [8, 16], [11, 13], [15, 11], t));
  }
  return { upper, lower, vein };
}

function distToPolyline(px, py, pts) {
  let minD = Infinity;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
    if (d < minD) minD = d;
  }
  return minD;
}

function isInsidePolygon(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

const { upper, lower, vein } = buildPolylineSamples(90);
const leafPoly = [...upper, ...lower.slice(1)];

function renderIcon(size, { maskable = false, cornerRadius = 0.22 } = {}) {
  const rgba = Buffer.alloc(size * size * 4);
  const bg = [0x24, 0x61, 0x3a]; // #24613A longan green
  const leafFill = [0x2d, 0x76, 0x47]; // subtle lifted green inside leaf
  const strokeWhite = [0xff, 0xff, 0xff];
  const veinCream = [0xf3, 0xed, 0xe0]; // #F3EDE0 warm cream

  // Leaf scale inside 24x24 viewBox -> larger safe padding for maskable icons
  const scaleSpan = maskable ? 0.56 : 0.68;
  const offset = (1 - scaleSpan) / 2;

  const aaSamples = [
    [0.25, 0.25],
    [0.75, 0.25],
    [0.25, 0.75],
    [0.75, 0.75],
  ];

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let rAcc = 0;
      let gAcc = 0;
      let bAcc = 0;
      let aAcc = 0;

      for (const [ox, oy] of aaSamples) {
        const nx = (x + ox) / size;
        const ny = (y + oy) / size;

        let alpha = 1;
        if (!maskable && cornerRadius > 0) {
          const sd = roundedRectAlpha(nx, ny, cornerRadius);
          if (sd > 0) alpha = 0;
        }
        if (alpha === 0) continue;

        let r = bg[0];
        let g = bg[1];
        let b = bg[2];

        // Map to 24x24 leaf coord space
        const lx = ((nx - offset) / scaleSpan) * 24;
        const ly = ((ny - offset) / scaleSpan) * 24;

        if (isInsidePolygon(lx, ly, leafPoly)) {
          r = leafFill[0];
          g = leafFill[1];
          b = leafFill[2];
        }

        const dOutline = Math.min(
          distToPolyline(lx, ly, upper),
          distToPolyline(lx, ly, lower)
        );
        const dVein = distToPolyline(lx, ly, vein);

        if (dOutline <= 0.98) {
          r = strokeWhite[0];
          g = strokeWhite[1];
          b = strokeWhite[2];
        } else if (dVein <= 0.88) {
          r = veinCream[0];
          g = veinCream[1];
          b = veinCream[2];
        }

        rAcc += r;
        gAcc += g;
        bAcc += b;
        aAcc += 255;
      }

      const idx = (y * size + x) * 4;
      const count = aaSamples.length;
      if (aAcc > 0) {
        const valid = aAcc / 255;
        rgba[idx] = Math.round(rAcc / valid);
        rgba[idx + 1] = Math.round(gAcc / valid);
        rgba[idx + 2] = Math.round(bAcc / valid);
        rgba[idx + 3] = Math.round(aAcc / count);
      }
    }
  }

  return encodePng(size, size, rgba);
}

const targets = [
  { file: "public/pwa-192x192.png", size: 192, maskable: false, cornerRadius: 0.22 },
  { file: "public/pwa-512x512.png", size: 512, maskable: false, cornerRadius: 0.22 },
  { file: "public/pwa-maskable-512x512.png", size: 512, maskable: true, cornerRadius: 0 },
  { file: "public/apple-touch-icon.png", size: 180, maskable: true, cornerRadius: 0 },
];

for (const t of targets) {
  const buf = renderIcon(t.size, {
    maskable: t.maskable,
    cornerRadius: t.cornerRadius,
  });
  fs.mkdirSync(path.dirname(t.file), { recursive: true });
  fs.writeFileSync(t.file, buf);
  console.log(`Generated ${t.file} (${t.size}x${t.size}, ${buf.length} bytes)`);
}
