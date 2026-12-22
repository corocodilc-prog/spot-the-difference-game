/* ==========================================================================
   PixelCity Engine — kits/raster-kit.js
   Endian-safe integer pixel buffer for offline tools and opt-in world packs.
   ========================================================================== */
(function (global) {
  'use strict';

  const PixelCity = global.PixelCity = global.PixelCity || {};
  const probe = new Uint32Array(1);
  const probeBytes = new Uint8Array(probe.buffer);
  probe[0] = 0x0a0b0c0d;
  const LITTLE_ENDIAN = probeBytes[0] === 0x0d;

  function clampByte(value) {
    const n = value | 0;
    return n < 0 ? 0 : (n > 255 ? 255 : n);
  }

  function packRGBA(r, g, b, a) {
    const rr = clampByte(r);
    const gg = clampByte(g);
    const bb = clampByte(b);
    const aa = clampByte(a === undefined ? 255 : a);
    if (LITTLE_ENDIAN) return (aa << 24) | (bb << 16) | (gg << 8) | rr;
    return (rr << 24) | (gg << 16) | (bb << 8) | aa;
  }

  function create(width, height) {
    const w = Math.max(0, width | 0);
    const h = Math.max(0, height | 0);
    const bytes = new Uint8ClampedArray(w * h * 4);
    const words = new Uint32Array(bytes.buffer);
    return {
      width: w,
      height: h,
      bytes: bytes,
      words: words,
      littleEndian: LITTLE_ENDIAN,
      clear(r, g, b, a) {
        const word = packRGBA(r, g, b, a);
        words.fill(word);
        return this;
      },
      setPixel(x, y, r, g, b, a) {
        const ix = x | 0;
        const iy = y | 0;
        if (ix < 0 || iy < 0 || ix >= w || iy >= h) return false;
        words[iy * w + ix] = packRGBA(r, g, b, a);
        return true;
      },
      toImageData(ctx) {
        if (!ctx || typeof ImageData === 'undefined') return null;
        return new ImageData(bytes, w, h);
      }
    };
  }

  PixelCity.RasterKit = {
    littleEndian: LITTLE_ENDIAN,
    packRGBA: packRGBA,
    create: create
  };
})(window);
