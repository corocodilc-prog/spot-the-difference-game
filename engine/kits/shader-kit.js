/* ==========================================================================
   PixelCity Engine — kits/shader-kit.js (Optional, Opt-In via manifest.js)
   Deterministic Pixel-Shader Noise, 4x4 Bayer Dithering & Palette Quantizer
   Bit-for-bit promoted from worlds/preikestolen/backdrop-pass1~3.js
   ========================================================================== */
(function (global) {
  'use strict';

  const PixelCity = global.PixelCity = global.PixelCity || {};

  // Signed 4x4 Bayer threshold matrix centered around 0
  const BAYER4 = [
    -0.46875,  0.03125, -0.34375,  0.15625,
     0.28125, -0.21875,  0.40625, -0.09375,
    -0.28125,  0.21875, -0.40625,  0.09375,
     0.46875, -0.03125,  0.34375, -0.15625
  ];

  function bayerAt(x, y) {
    return BAYER4[((y & 3) << 2) | (x & 3)];
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(e0, e1, x) {
    if (e1 === e0) return x < e0 ? 0 : 1;
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function hash2(ix, iy) {
    let n = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) * 2.3283064365386963e-10;
  }

  function vnoise(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy);
    const b = hash2(ix + 1, iy);
    const c = hash2(ix, iy + 1);
    const d = hash2(ix + 1, iy + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }

  function fbm2(x, y, sx1, ox1, sy1, oy1) {
    const _sx1 = sx1 === undefined ? 2.03 : sx1;
    const _ox1 = ox1 === undefined ? 17.1 : ox1;
    const _sy1 = sy1 === undefined ? 2.01 : sy1;
    const _oy1 = oy1 === undefined ? 9.7 : oy1;
    return 0.6667 * vnoise(x, y) +
           0.3333 * vnoise(x * _sx1 + _ox1, y * _sy1 + _oy1);
  }

  function fbm3(x, y, sx1, ox1, sy1, oy1, sx2, ox2, sy2, oy2) {
    const _sx1 = sx1 === undefined ? 2.04 : sx1;
    const _ox1 = ox1 === undefined ? 19.3 : ox1;
    const _sy1 = sy1 === undefined ? 2.02 : sy1;
    const _oy1 = oy1 === undefined ? 7.1 : oy1;
    const _sx2 = sx2 === undefined ? 4.09 : sx2;
    const _ox2 = ox2 === undefined ? 41.7 : ox2;
    const _sy2 = sy2 === undefined ? 4.05 : sy2;
    const _oy2 = oy2 === undefined ? 23.9 : oy2;
    return 0.5714 * vnoise(x, y) +
           0.2857 * vnoise(x * _sx1 + _ox1, y * _sy1 + _oy1) +
           0.1429 * vnoise(x * _sx2 + _ox2, y * _sy2 + _oy2);
  }

  function ridge2(x, y, sx1, ox1, sy1, oy1, w0, w1) {
    const _sx1 = sx1 === undefined ? 2.07 : sx1;
    const _ox1 = ox1 === undefined ? 13.1 : ox1;
    const _sy1 = sy1 === undefined ? 2.05 : sy1;
    const _oy1 = oy1 === undefined ? 29.3 : oy1;
    const _w0 = w0 === undefined ? 0.6667 : w0;
    const _w1 = w1 === undefined ? 0.3333 : w1;
    const a = 1.0 - Math.abs(vnoise(x, y) * 2.0 - 1.0);
    const b = 1.0 - Math.abs(vnoise(x * _sx1 + _ox1, y * _sy1 + _oy1) * 2.0 - 1.0);
    return a * _w0 + b * _w1;
  }

  function ridge3(x, y) {
    const a = 1.0 - Math.abs(vnoise(x, y) * 2.0 - 1.0);
    const b = 1.0 - Math.abs(vnoise(x * 2.05 + 11.3, y * 2.03 + 23.1) * 2.0 - 1.0);
    const c = 1.0 - Math.abs(vnoise(x * 4.11 + 31.7, y * 4.07 + 13.9) * 2.0 - 1.0);
    return a * 0.5714 + b * 0.2857 + c * 0.1429;
  }

  function evalProfile(pts, x) {
    if (x <= pts[0][0]) return pts[0][1];
    const last = pts.length - 1;
    if (x >= pts[last][0]) return pts[last][1];
    for (let i = 0; i < last; i++) {
      const x0 = pts[i][0];
      const x1 = pts[i + 1][0];
      if (x >= x0 && x <= x1) {
        const t = (x - x0) / (x1 - x0);
        const s = t * t * (3 - 2 * t);
        return pts[i][1] + (pts[i + 1][1] - pts[i][1]) * s;
      }
    }
    return pts[last][1];
  }

  function quantize(pal, t, bayer, span) {
    const maxIdx = pal.length - 1;
    const sc = clamp(t, 0, 1) * maxIdx;
    const i0 = Math.floor(sc);
    const f = sc - i0;
    let idx = i0;
    if (i0 < maxIdx && f > 0.5 + bayer * span) {
      idx = i0 + 1;
    }
    return pal[idx];
  }

  PixelCity.ShaderKit = {
    BAYER4: BAYER4,
    bayerAt: bayerAt,
    clamp: clamp,
    lerp: lerp,
    smoothstep: smoothstep,
    hash2: hash2,
    vnoise: vnoise,
    fbm2: fbm2,
    fbm3: fbm3,
    ridge2: ridge2,
    ridge3: ridge3,
    evalProfile: evalProfile,
    quantize: quantize
  };
})(window);
