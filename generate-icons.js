// Generate minimal PNG icons for Chrome extension
// No dependencies - uses only Node.js built-in zlib

const zlib = require('zlib');
const fs = require('fs');
const path = require('path');

const iconDir = path.join(__dirname, 'icons');

// CRC32 implementation for PNG (IEEE 802.3 polynomial)
function makeCRC32Table() {
  const table = new Int32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c;
  }
  return table;
}

const crcTable = makeCRC32Table();

function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  }
  c = (c ^ 0xFFFFFFFF) >>> 0;
  const buf4 = Buffer.allocUnsafe(4);
  buf4.writeUInt32BE(c, 0);
  return buf4;
}

function createPNG(width, height, r, g, b, a) {
  a = a || 255;
  const chunks = [];

  // PNG signature (8 bytes)
  chunks.push(Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]));

  // IHDR
  const ihdr = Buffer.allocUnsafe(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 6;  // color type: RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace
  chunks.push(createChunk('IHDR', ihdr));

  // IDAT - image data
  const raw = Buffer.allocUnsafe(height * (1 + width * 4));
  let offset = 0;
  for (let y = 0; y < height; y++) {
    raw[offset++] = 0; // filter: none
    for (let x = 0; x < width; x++) {
      raw[offset++] = r;
      raw[offset++] = g;
      raw[offset++] = b;
      raw[offset++] = a;
    }
  }
  const compressed = zlib.deflateSync(raw, { level: 9 });
  chunks.push(createChunk('IDAT', compressed));

  // IEND
  chunks.push(createChunk('IEND', Buffer.alloc(0)));

  return Buffer.concat(chunks);
}

function createChunk(type, data) {
  const typeB = Buffer.from(type, 'ascii');
  const lenB = Buffer.allocUnsafe(4);
  lenB.writeUInt32BE(data.length, 0);
  const crcB = crc32(Buffer.concat([typeB, data]));
  return Buffer.concat([lenB, typeB, data, crcB]);
}

// Create a clock-shaped icon: dark circle with white hands
// We'll generate simple colored icons at 3 sizes
const sizes = [16, 48, 128];

sizes.forEach(size => {
  // Create a recognizable "clock/time" icon
  // Blue background circle, white clock hands
  const cx = size / 2, cy = size / 2, radius = size * 0.42;

  const png = Buffer.allocUnsafe(
    8 + // signature
    4 + 4 + 13 + 4 + // IHDR
    4 + 4 + (size * (1 + size * 4)) + 4 + // IDAT (max size, actual will be less via compression)
    4 + 4 + 4 // IEND
  );

  // We'll generate pixel by pixel into raw buffer then PNG-encode
  const rawPixels = Buffer.allocUnsafe(size * (1 + size * 4));
  let off = 0;
  for (let y = 0; y < size; y++) {
    rawPixels[off++] = 0; // filter byte
    for (let x = 0; x < size; x++) {
      const dx = x - cx + 0.5;
      const dy = y - cy + 0.5;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // Background: dark rounded rect
      const isBg = dist < radius + 1;
      const borderDist = Math.abs(dist - radius);

      let r = 0, g = 0, b = 0, a = 0;

      if (isBg && borderDist < 2) {
        // Border ring
        r = 88; g = 166; b = 255; a = 255;
      } else if (isBg) {
        // Fill
        r = 13; g = 17; b = 23; a = 255;
      }

      // Clock hands (simplified for small icons)
      if (isBg) {
        // Hour hand pointing at ~10 o'clock
        if (size >= 48) {
          const angle1 = -Math.PI / 3; // 10 o'clock
          const hx1 = cx + Math.cos(angle1) * radius * 0.5;
          const hy1 = cy + Math.sin(angle1) * radius * 0.5;
          const distToHand1 = distToLine(x, y, cx, cy, hx1, hy1);
          if (distToHand1 < 1.8 && dist < radius * 0.55) {
            r = 255; g = 255; b = 255; a = 255;
          }

          // Minute hand pointing at ~2 o'clock
          const angle2 = Math.PI / 6;
          const hx2 = cx + Math.cos(angle2) * radius * 0.7;
          const hy2 = cy + Math.sin(angle2) * radius * 0.7;
          const distToHand2 = distToLine(x, y, cx, cy, hx2, hy2);
          if (distToHand2 < 1.5 && dist < radius * 0.75) {
            r = 255; g = 255; b = 255; a = 255;
          }
        } else {
          // For 16px, just draw simple cross lines
          if ((x >= cx - 1 && x <= cx + 1 && y >= cy - radius * 0.5 && y <= cy) ||
              (y >= cy - 1 && y <= cy + 1 && x >= cx && x <= cx + radius * 0.6)) {
            r = 255; g = 255; b = 255; a = 255;
          }
        }

        // Center dot
        if (dist < 1.5 && size >= 24) {
          r = 255; g = 255; b = 255; a = 255;
        }
      }

      rawPixels[off++] = r;
      rawPixels[off++] = g;
      rawPixels[off++] = b;
      rawPixels[off++] = a;
    }
  }

  const compressed = zlib.deflateSync(rawPixels, { level: 9 });
  const ihdr = Buffer.allocUnsafe(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

  const out = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
    createChunk('IHDR', ihdr),
    createChunk('IDAT', compressed),
    createChunk('IEND', Buffer.alloc(0)),
  ]);

  fs.writeFileSync(path.join(iconDir, `icon${size}.png`), out);
  console.log(`Created icon${size}.png (${out.length} bytes)`);
});

function distToLine(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.sqrt((px - x1) ** 2 + (py - y1) ** 2);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const nearX = x1 + t * dx;
  const nearY = y1 + t * dy;
  return Math.sqrt((px - nearX) ** 2 + (py - nearY) ** 2);
}

console.log('Done! All icons generated.');
