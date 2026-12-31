// Four.js — image helpers for glTF textures and IBL.
// Zero-dependency PNG decode (8-bit, no interlace) plus pixel extraction
// from browser images/canvases. JPEG/WebP decode uses createImageBitmap
// when the host provides it.

const PNG_SIG = [137, 80, 78, 71, 13, 10, 26, 10];

function crc32(bytes, start, end) {
  let c = 0xffffffff;
  for (let i = start; i < end; i++) {
    c ^= bytes[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

async function inflateZlib(bytes) {
  if (typeof DecompressionStream === 'function') {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  throw new Error('PNG decode needs DecompressionStream');
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function unfilter(raw, width, height, bpp) {
  const stride = width * bpp;
  const out = new Uint8Array(stride * height);
  let src = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[src++];
    const row = y * stride;
    const prev = (y - 1) * stride;
    for (let x = 0; x < stride; x++) {
      const v = raw[src++];
      const a = x >= bpp ? out[row + x - bpp] : 0;
      const b = y > 0 ? out[prev + x] : 0;
      const c = y > 0 && x >= bpp ? out[prev + x - bpp] : 0;
      let recon = v;
      if (filter === 1) recon = (v + a) & 255;
      else if (filter === 2) recon = (v + b) & 255;
      else if (filter === 3) recon = (v + ((a + b) >> 1)) & 255;
      else if (filter === 4) recon = (v + paeth(a, b, c)) & 255;
      else if (filter !== 0) throw new Error(`PNG filter ${filter} is not supported`);
      out[row + x] = recon;
    }
  }
  return out;
}

function expandToRGBA(src, width, height, colorType) {
  const out = new Uint8Array(width * height * 4);
  if (colorType === 6) { out.set(src); return out; }
  let si = 0;
  for (let i = 0; i < width * height; i++) {
    const di = i * 4;
    if (colorType === 2) {
      out[di] = src[si++]; out[di + 1] = src[si++]; out[di + 2] = src[si++]; out[di + 3] = 255;
    } else if (colorType === 0) {
      const g = src[si++];
      out[di] = g; out[di + 1] = g; out[di + 2] = g; out[di + 3] = 255;
    } else if (colorType === 4) {
      const g = src[si++];
      out[di] = g; out[di + 1] = g; out[di + 2] = g; out[di + 3] = src[si++];
    } else {
      throw new Error(`PNG color type ${colorType} is not supported`);
    }
  }
  return out;
}

/** Decode an 8-bit PNG into { width, height, data: Uint8ClampedArray RGBA }. */
export async function decodePNG(bytes) {
  const src = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (src.length < 24) throw new Error('PNG too small');
  for (let i = 0; i < 8; i++) if (src[i] !== PNG_SIG[i]) throw new Error('not a PNG');
  let offset = 8;
  let width = 0, height = 0, bitDepth = 0, colorType = 0, interlace = 0;
  const idat = [];
  while (offset + 12 <= src.length) {
    const len = (src[offset] << 24) | (src[offset + 1] << 16) | (src[offset + 2] << 8) | src[offset + 3];
    const type = String.fromCharCode(src[offset + 4], src[offset + 5], src[offset + 6], src[offset + 7]);
    const dataStart = offset + 8;
    const dataEnd = dataStart + len;
    if (dataEnd + 4 > src.length) throw new Error('PNG chunk truncated');
    if (type === 'IHDR') {
      width = (src[dataStart] << 24) | (src[dataStart + 1] << 16) | (src[dataStart + 2] << 8) | src[dataStart + 3];
      height = (src[dataStart + 4] << 24) | (src[dataStart + 5] << 16) | (src[dataStart + 6] << 8) | src[dataStart + 7];
      bitDepth = src[dataStart + 8];
      colorType = src[dataStart + 9];
      interlace = src[dataStart + 12];
    } else if (type === 'IDAT') {
      idat.push(src.subarray(dataStart, dataEnd));
    } else if (type === 'IEND') {
      break;
    }
    offset = dataEnd + 4;
  }
  if (!(width > 0 && height > 0) || width > 8192 || height > 8192) throw new Error('PNG size out of range');
  if (bitDepth !== 8) throw new Error('only 8-bit PNG is supported');
  if (interlace) throw new Error('interlaced PNG is not supported');
  if (![0, 2, 4, 6].includes(colorType)) throw new Error(`PNG color type ${colorType} is not supported`);
  let packedLen = 0;
  for (const part of idat) packedLen += part.length;
  const packed = new Uint8Array(packedLen);
  let p = 0;
  for (const part of idat) { packed.set(part, p); p += part.length; }
  const inflated = await inflateZlib(packed);
  const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 4 ? 2 : 1;
  const expected = (width * bpp + 1) * height;
  if (inflated.length < expected) throw new Error('PNG pixel data truncated');
  const recon = unfilter(inflated, width, height, bpp);
  return { width, height, data: expandToRGBA(recon, width, height, colorType) };
}

function adler32(bytes) {
  let a = 1, b = 0;
  for (let i = 0; i < bytes.length; i++) {
    a = (a + bytes[i]) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

async function deflateZlib(bytes) {
  if (typeof CompressionStream === 'function') {
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  // Store-only zlib fallback so tests can still round-trip without CompressionStream.
  const out = new Uint8Array(2 + 5 + bytes.length + 4);
  out[0] = 0x78; out[1] = 0x01;
  out[2] = 0x01; // final stored block
  out[3] = bytes.length & 255;
  out[4] = (bytes.length >> 8) & 255;
  out[5] = (~bytes.length) & 255;
  out[6] = ((~bytes.length) >> 8) & 255;
  out.set(bytes, 7);
  const ad = adler32(bytes);
  const end = 7 + bytes.length;
  out[end] = (ad >>> 24) & 255;
  out[end + 1] = (ad >>> 16) & 255;
  out[end + 2] = (ad >>> 8) & 255;
  out[end + 3] = ad & 255;
  return out;
}

function writeChunk(type, data) {
  const out = new Uint8Array(12 + data.length);
  const n = data.length;
  out[0] = (n >>> 24) & 255; out[1] = (n >>> 16) & 255; out[2] = (n >>> 8) & 255; out[3] = n & 255;
  out[4] = type.charCodeAt(0); out[5] = type.charCodeAt(1); out[6] = type.charCodeAt(2); out[7] = type.charCodeAt(3);
  out.set(data, 8);
  const crc = crc32(out, 4, 8 + n);
  out[8 + n] = (crc >>> 24) & 255;
  out[9 + n] = (crc >>> 16) & 255;
  out[10 + n] = (crc >>> 8) & 255;
  out[11 + n] = crc & 255;
  return out;
}

/** Encode RGBA pixels as an 8-bit PNG. Used by tests and texture export. */
export async function encodePNG(width, height, rgba) {
  const w = Math.max(1, width | 0), h = Math.max(1, height | 0);
  const raw = new Uint8Array((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    raw.set(rgba.subarray(y * w * 4, (y + 1) * w * 4), y * (w * 4 + 1) + 1);
  }
  const ihdr = new Uint8Array(13);
  ihdr[0] = (w >>> 24) & 255; ihdr[1] = (w >>> 16) & 255; ihdr[2] = (w >>> 8) & 255; ihdr[3] = w & 255;
  ihdr[4] = (h >>> 24) & 255; ihdr[5] = (h >>> 16) & 255; ihdr[6] = (h >>> 8) & 255; ihdr[7] = h & 255;
  ihdr[8] = 8; ihdr[9] = 6;
  const idat = await deflateZlib(raw);
  const parts = [
    new Uint8Array(PNG_SIG),
    writeChunk('IHDR', ihdr),
    writeChunk('IDAT', idat),
    writeChunk('IEND', new Uint8Array(0)),
  ];
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

export function isPNG(bytes) {
  const src = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  if (src.length < 8) return false;
  for (let i = 0; i < 8; i++) if (src[i] !== PNG_SIG[i]) return false;
  return true;
}

/** Pull RGBA pixels from a Texture-like object, canvas, or ImageBitmap. */
export function pixelsFromSource(src) {
  if (!src) return null;
  if (src.pixels?.data && src.pixels.width && src.pixels.height) return src.pixels;
  if (src.data && src.width && src.height && (src.data.length >= src.width * src.height * 4)) {
    return { width: src.width, height: src.height, data: src.data };
  }
  const image = src.image || src;
  if (image?.data && image.width && image.height) {
    return { width: image.width, height: image.height, data: image.data };
  }
  const w = image?.width || image?.videoWidth || 0;
  const h = image?.height || image?.videoHeight || 0;
  if (!(w > 0 && h > 0) || typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(image, 0, 0);
    const img = ctx.getImageData(0, 0, w, h);
    return { width: w, height: h, data: img.data };
  } catch {
    return null;
  }
}

/**
 * Decode compressed image bytes. PNG is handled in-process; other formats
 * use createImageBitmap / Image when available.
 */
export async function decodeImageBytes(bytes, mimeType = 'image/png') {
  const src = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (isPNG(src) || /png/i.test(mimeType || '')) {
    try { return await decodePNG(src); } catch (err) {
      if (!/jpeg|webp|gif/i.test(mimeType || '')) throw err;
    }
  }
  if (typeof createImageBitmap === 'function') {
    const blob = new Blob([src], { type: mimeType || 'image/png' });
    const bitmap = await createImageBitmap(blob);
    const pixels = pixelsFromSource(bitmap);
    if (pixels) return pixels;
    return { width: bitmap.width, height: bitmap.height, image: bitmap };
  }
  if (typeof Image !== 'undefined') {
    const url = URL.createObjectURL(new Blob([src], { type: mimeType || 'image/png' }));
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('image decode failed'));
        el.src = url;
      });
      const pixels = pixelsFromSource(img);
      if (pixels) return pixels;
      return { width: img.width, height: img.height, image: img };
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  throw new Error(`cannot decode ${mimeType || 'image'} in this environment`);
}
