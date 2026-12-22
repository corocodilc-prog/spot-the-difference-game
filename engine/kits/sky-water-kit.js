/* ==========================================================================
   PixelCity Engine — kits/sky-water-kit.js (City-Agnostic)
   Reusable 16-Bit Sky Bands, Celestial Glow, Stars, Clouds & Water Kit
   ========================================================================== */
(function (global) {
  'use strict';

  const PixelCity = global.PixelCity = global.PixelCity || {};

  const DEFAULT_STAR_COLORS = ['#ffffff', '#fff2cc', '#cfe8ff', '#ffd9c2'];
  const DEFAULT_CLOUD_PALETTE = {
    cloudShade: '#c49aa0',
    cloudMid: '#e8c4b8',
    cloudBright: '#fff2e0'
  };

  // Four-lobe cumulus profile offsets normalized to scale = 1
  const CLOUD_LOBES = [
    { ox: -36, oy:  4, rx: 28, ry:  9 },
    { ox: -14, oy: -4, rx: 32, ry: 13 },
    { ox:  14, oy: -2, rx: 30, ry: 12 },
    { ox:  38, oy:  5, rx: 26, ry:  8 }
  ];

  const SkyWaterKit = {
    drawSkyBands(ctx, width, bands, ditherSeams) {
      if (!ctx || !bands || bands.length === 0) return;
      const W = Math.round(width);

      for (let i = 0; i < bands.length; i++) {
        const b = bands[i];
        ctx.fillStyle = b.col;
        ctx.fillRect(0, Math.round(b.y), W, Math.round(b.h));
      }

      if (!ditherSeams || ditherSeams.length === 0) return;
      const DrawUtils = PixelCity.DrawUtils;

      for (let s = 0; s < ditherSeams.length; s++) {
        const dm = ditherSeams[s];
        const sx = typeof dm.x0 === 'number' ? Math.round(dm.x0) : 0;
        const sw = typeof dm.w === 'number' ? Math.round(dm.w) : W;
        const sy = Math.round(dm.y);
        const sh = Math.round(dm.h);
        const threshold = typeof dm.threshold === 'number' ? dm.threshold : 0.62;
        DrawUtils.drawDitherSeam(ctx, sx, sy, sw, sh, dm.col, threshold);
      }
    },

    drawCelestialGlow(ctx, cx, cy, rings) {
      if (!ctx || !rings || rings.length === 0) return;
      const DrawUtils = PixelCity.DrawUtils;
      const ix = Math.round(cx);
      const iy = Math.round(cy);

      for (let i = 0; i < rings.length; i++) {
        const ring = rings[i];
        const hasAlpha = typeof ring.alpha === 'number';
        if (hasAlpha) ctx.globalAlpha = ring.alpha;
        ctx.fillStyle = ring.col;
        DrawUtils.fillPixelEllipse(ctx, ix, iy, Math.round(ring.rx), Math.round(ring.ry));
        if (hasAlpha) ctx.globalAlpha = 1;
      }
    },

    drawStars(ctx, x, y, w, h, count, seed, colors) {
      if (!ctx || !count || count <= 0) return;
      const MathUtils = PixelCity.MathUtils;
      const palette = (colors && colors.length > 0) ? colors : DEFAULT_STAR_COLORS;
      const sd = typeof seed === 'number' ? seed : 17;
      const ix = Math.round(x);
      const iy = Math.round(y);
      const iw = Math.max(1, Math.round(w));
      const ih = Math.max(1, Math.round(h));

      for (let i = 0; i < count; i++) {
        const sx = ix + Math.floor(MathUtils.hash2D(i * 7 + sd, sd * 3 + 11) * iw);
        const sy = iy + Math.floor(MathUtils.hash2D(i * 13 + sd, sd * 5 + 29) * ih);
        const bright = MathUtils.hash2D(i * 19 + 3, sd + 7);
        const col = palette[i % palette.length];

        ctx.fillStyle = col;
        if (bright > 0.90) {
          // Crisp 1px pixel sparkle cross
          ctx.globalAlpha = 0.45;
          ctx.fillRect(sx - 1, sy, 3, 1);
          ctx.fillRect(sx, sy - 1, 1, 3);
          ctx.globalAlpha = 1;
          ctx.fillRect(sx, sy, 1, 1);
        } else if (bright > 0.72) {
          ctx.globalAlpha = 0.85;
          ctx.fillRect(sx, sy, 2, 2);
          ctx.globalAlpha = 1;
        } else {
          ctx.globalAlpha = 0.55 + bright * 0.4;
          ctx.fillRect(sx, sy, 1, 1);
          ctx.globalAlpha = 1;
        }
      }
    },

    drawClouds(ctx, clouds, palette) {
      if (!ctx || !clouds || clouds.length === 0) return;
      const DrawUtils = PixelCity.DrawUtils;
      const p = palette || DEFAULT_CLOUD_PALETTE;
      const shadeCol = p.cloudShade || DEFAULT_CLOUD_PALETTE.cloudShade;
      const midCol = p.cloudMid || DEFAULT_CLOUD_PALETTE.cloudMid;
      const brightCol = p.cloudBright || DEFAULT_CLOUD_PALETTE.cloudBright;

      for (let i = 0; i < clouds.length; i++) {
        const c = clouds[i];
        const s = typeof c.s === 'number' ? c.s : 1.0;

        // Layer 1: shaded warm/cool underbelly
        ctx.fillStyle = shadeCol;
        for (let k = 0; k < CLOUD_LOBES.length; k++) {
          const lb = CLOUD_LOBES[k];
          DrawUtils.fillPixelEllipse(
            ctx,
            Math.round(c.x + lb.ox * s),
            Math.round(c.y + lb.oy * s + 4),
            Math.round(lb.rx * s),
            Math.round(lb.ry * s)
          );
        }

        // Layer 2: midtone cloud body
        ctx.fillStyle = midCol;
        for (let k = 0; k < CLOUD_LOBES.length; k++) {
          const lb = CLOUD_LOBES[k];
          DrawUtils.fillPixelEllipse(
            ctx,
            Math.round(c.x + lb.ox * s),
            Math.round(c.y + lb.oy * s + 1),
            Math.max(2, Math.round(lb.rx * s - 2)),
            Math.max(2, Math.round(lb.ry * s - 1))
          );
        }

        // Layer 3: sunlit upper puffs
        ctx.fillStyle = brightCol;
        for (let k = 0; k < CLOUD_LOBES.length; k++) {
          const lb = CLOUD_LOBES[k];
          DrawUtils.fillPixelEllipse(
            ctx,
            Math.round(c.x + lb.ox * s - 2),
            Math.round(c.y + lb.oy * s - 2),
            Math.max(2, Math.round(lb.rx * s * 0.74)),
            Math.max(2, Math.round(lb.ry * s * 0.64))
          );
        }

        // Layer 4: crisp top-left golden-cream crown specular rim
        ctx.fillStyle = '#fffbf0';
        for (let k = 1; k < CLOUD_LOBES.length - 1; k++) {
          const lb = CLOUD_LOBES[k];
          DrawUtils.fillPixelEllipse(
            ctx,
            Math.round(c.x + lb.ox * s - 5),
            Math.round(c.y + lb.oy * s - 5),
            Math.max(2, Math.round(lb.rx * s * 0.42)),
            Math.max(1, Math.round(lb.ry * s * 0.34))
          );
        }
      }
    },

    drawWaterBody(ctx, bands, rippleOpts) {
      if (!ctx || !bands || bands.length === 0) return;

      for (let i = 0; i < bands.length; i++) {
        const b = bands[i];
        ctx.fillStyle = b.col;
        ctx.fillRect(
          typeof b.x === 'number' ? Math.round(b.x) : 0,
          Math.round(b.y),
          Math.round(b.w),
          Math.round(b.h)
        );
      }

      if (!rippleOpts || !rippleOpts.count) return;
      const MathUtils = PixelCity.MathUtils;
      const count = rippleOpts.count;
      const x0 = typeof rippleOpts.x0 === 'number' ? rippleOpts.x0 : 0;
      const width = typeof rippleOpts.width === 'number' ? rippleOpts.width : 800;
      const y0 = typeof rippleOpts.y0 === 'number' ? rippleOpts.y0 : 0;
      const height = typeof rippleOpts.height === 'number' ? rippleOpts.height : 100;
      const hasSparkle = typeof rippleOpts.sparkleMinX === 'number' && typeof rippleOpts.sparkleMaxX === 'number';
      const sparkleMinX = rippleOpts.sparkleMinX;
      const sparkleMaxX = rippleOpts.sparkleMaxX;
      const sparkleCol = rippleOpts.sparkleCol || '#fae2a8';
      const darkCol = rippleOpts.darkCol || '#48767a';
      const lightCol = rippleOpts.lightCol || '#a3d4cf';
      const seedA = typeof rippleOpts.seedA === 'number' ? rippleOpts.seedA : 7;
      const seedB = typeof rippleOpts.seedB === 'number' ? rippleOpts.seedB : 19;

      for (let i = 0; i < count; i++) {
        const rx = Math.floor(x0 + MathUtils.hash2D(i, seedA) * width);
        const ry = Math.floor(y0 + MathUtils.hash2D(i, seedB) * height);
        const rw = 4 + (i % 16);
        if (hasSparkle && rx > sparkleMinX && rx < sparkleMaxX && (i & 1) === 0) {
          ctx.fillStyle = sparkleCol;
        } else if (i % 5 === 0) {
          ctx.fillStyle = darkCol;
        } else {
          ctx.fillStyle = lightCol;
        }
        ctx.fillRect(rx, ry, rw, 1);
      }
    },

    drawWaterReflection(ctx, x, y, w, h, col, alpha, seed) {
      if (!ctx || w <= 0 || h <= 0) return;
      const MathUtils = PixelCity.MathUtils;
      const ix = Math.round(x);
      const iy = Math.round(y);
      const iw = Math.round(w);
      const ih = Math.round(h);
      const sd = typeof seed === 'number' ? seed : 31;
      const baseAlpha = typeof alpha === 'number' ? alpha : 0.36;

      ctx.fillStyle = col || '#ffe294';
      for (let dy = 0; dy < ih; dy += 2) {
        const frac = dy / Math.max(1, ih);
        const h1 = MathUtils.hash2D(ix + dy * 3, sd + dy);
        const h2 = MathUtils.hash2D(iy + dy * 7, sd * 2 + 5);
        // Taper width and break into shimmering scanlines deeper into water
        if (frac > 0.55 && h2 < frac * 0.45) continue;
        const lineW = Math.max(2, Math.round(iw * (1 - frac * 0.45) * (0.68 + h1 * 0.32)));
        const sway = Math.round((h2 - 0.5) * 6);
        const lx = ix + Math.floor((iw - lineW) * 0.5) + sway;

        ctx.globalAlpha = Math.max(0.06, baseAlpha * (1 - frac * 0.62));
        ctx.fillRect(lx, iy + dy, lineW, dy < ih * 0.3 ? 2 : 1);
      }
      ctx.globalAlpha = 1;
    },

    drawWaterfrontEmbankment(ctx, x, y, w, layers) {
      if (!ctx || !layers || layers.length === 0) return;
      const ix = Math.round(x);
      const iw = Math.round(w);
      let curY = Math.round(y);

      for (let i = 0; i < layers.length; i++) {
        const ly = layers[i];
        const lh = Math.max(1, Math.round(ly.h));
        ctx.fillStyle = ly.col;
        ctx.fillRect(ix, curY, iw, lh);

        if (ly.dashCol) {
          const step = Math.max(4, Math.round(ly.dashStep || 16));
          const dashW = Math.max(1, Math.round(ly.dashW || 6));
          const dashH = Math.max(1, Math.round(ly.dashH || 1));
          const dashY = curY + Math.floor((lh - dashH) * 0.5);
          ctx.fillStyle = ly.dashCol;
          for (let dx = ix + 2; dx < ix + iw - dashW; dx += step) {
            ctx.fillRect(dx, dashY, dashW, dashH);
          }
        }
        curY += lh;
      }
    }
  };

  PixelCity.SkyWaterKit = SkyWaterKit;
})(window);
