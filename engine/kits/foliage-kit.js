/* ==========================================================================
   PixelCity Engine — kits/foliage-kit.js (City-Agnostic)
   Reusable 16-Bit Conifer, Broadleaf (Green/Olive/Autumn/Cherry), Pine, Palm,
   Roadside Trees & RegionMask-Aware Y-Sorted Forest Clustering
   ========================================================================== */
(function (global) {
  'use strict';

  const PixelCity = global.PixelCity = global.PixelCity || {};

  const DEFAULT_SPECIES_MIX = ['conifer', 'conifer', 'broadleaf', 'broadleaf', 'pine'];
  const DEFAULT_BLOCKED_TAGS = ['water', 'road', 'plaza', 'building'];

  const BROADLEAF_VARIANTS = {
    green:        { outline: '#142414', dark: '#1e331b', mid: '#354f27', light: '#567334', rim: '#859c4c' },
    olive:        { outline: '#142414', dark: '#1e331b', mid: '#495e2d', light: '#6c823b', rim: '#859c4c' },
    autumn:       { outline: '#291a12', dark: '#5c3c24', mid: '#8c5c30', light: '#bd873e', rim: '#deb05b' },
    mapleRed:     { outline: '#2b1310', dark: '#6e231c', mid: '#b53b2d', light: '#de5b43', rim: '#f79972' },
    ginkgoYellow: { outline: '#2b2010', dark: '#78571c', mid: '#bd8e2a', light: '#e8bd46', rim: '#ffe484' },
    cherry:       { outline: '#3d1e2b', dark: '#783c52', mid: '#c97493', light: '#f0a8c0', rim: '#ffe0ec' }
  };

  function resolveBroadleafVariant(variant, seed) {
    if (variant && variant !== 'auto' && BROADLEAF_VARIANTS[variant]) {
      return BROADLEAF_VARIANTS[variant];
    }
    const s = Math.abs(Math.round(seed || 0));
    if (s % 7 === 0) return BROADLEAF_VARIANTS.autumn;
    if (s % 4 === 0) return BROADLEAF_VARIANTS.olive;
    return BROADLEAF_VARIANTS.green;
  }

  const FoliageKit = {
    drawConifer(ctx, cx, cy, r, seed, palette) {
      if (!ctx) return;
      const p = palette || {};
      const outline = p.outline || '#1e1916';
      const forestOutline = p.forestOutline || '#142414';
      const trunkCol = p.trunk || '#5c3c28';
      const shadeCol = p.coniferShade || '#1b3019';
      const midA = p.coniferMidA || '#2e4a26';
      const midB = p.coniferMidB || '#39572b';
      const lightCol = p.coniferLight || '#5d7a3b';

      const ix = Math.round(cx);
      const iy = Math.round(cy);
      const rad = Math.max(5, Math.round(r || 12));
      const sd = Math.abs(Math.round(seed || 0));
      const h = Math.round(rad * 1.9);
      const topY = iy - Math.round(h * 0.72);

      // Soft pixel ground shadow
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = '#0c140c';
      ctx.fillRect(ix - Math.floor(rad * 0.7), iy + Math.floor(rad * 0.45), Math.floor(rad * 1.4), 4);
      ctx.globalAlpha = 1;

      // Slender dark trunk
      ctx.fillStyle = outline;
      ctx.fillRect(ix - 2, iy, 4, Math.floor(rad * 0.55) + 3);
      ctx.fillStyle = trunkCol;
      ctx.fillRect(ix - 1, iy, 2, Math.floor(rad * 0.55) + 2);

      // 4 crisp stepped triangular conifer bough tiers (jagged pixel silhouette, zero round blobs)
      const tiers = 4;
      const midCol = (sd % 3 === 0) ? midA : midB;
      for (let t = 0; t < tiers; t++) {
        const ty = topY + Math.floor((t / tiers) * (h * 0.78));
        const th = Math.max(5, Math.floor(h * 0.30));
        const halfW = Math.max(3, Math.floor(rad * (0.28 + t * 0.24)));

        for (let row = 0; row < th; row += 2) {
          const frac = (row + 1) / th;
          const span = Math.max(2, Math.floor(halfW * frac));
          // 1px dark outer needle outline
          ctx.fillStyle = forestOutline;
          ctx.fillRect(ix - span - 1, ty + row, span * 2 + 2, 2);
          // Deep shaded right half
          ctx.fillStyle = shadeCol;
          ctx.fillRect(ix, ty + row, span, 2);
          // Mid sunlit left half
          ctx.fillStyle = midCol;
          ctx.fillRect(ix - span, ty + row, span + 1, 2);
          // Sunlit far-left needle highlight
          if (span >= 4) {
            ctx.fillStyle = lightCol;
            ctx.fillRect(ix - span, ty + row, Math.max(2, Math.floor(span * 0.45)), 2);
          }
        }
      }

      // Sharp pixel treetop spire
      ctx.fillStyle = forestOutline;
      ctx.fillRect(ix - 1, topY - 2, 2, 3);
    },

    drawCypress(ctx, cx, cy, r, seed, palette, variant) {
      if (!ctx) return;
      const p = palette || {};
      const vCols = (variant && variant !== 'auto' && BROADLEAF_VARIANTS[variant]) ? BROADLEAF_VARIANTS[variant] : null;
      const outline = p.outline || '#1e1916';
      const forestOutline = vCols ? vCols.outline : (p.forestOutline || '#142414');
      const trunkCol = p.trunk || '#5c3c28';
      const darkCol = vCols ? vCols.dark : (p.pineDark || '#1b3019');
      const midCol = vCols ? vCols.mid : (((Math.abs(Math.round(seed || 0)) & 1) === 0) ? '#2f522b' : '#3d6330');
      const lightCol = vCols ? vCols.light : '#6e8f42';

      const ix = Math.round(cx);
      const iy = Math.round(cy);
      const rad = Math.max(5, Math.round(r || 10));
      const h = Math.round(rad * 2.35);
      const halfW = Math.max(3, Math.round(rad * 0.48));
      const topY = iy - Math.round(h * 0.80);

      // Soft ground shadow
      ctx.globalAlpha = 0.26;
      ctx.fillStyle = '#0c140c';
      ctx.fillRect(ix - halfW, iy + 3, halfW * 2 + 1, 3);
      ctx.globalAlpha = 1;

      // Slender upright trunk
      ctx.fillStyle = outline;
      ctx.fillRect(ix - 1, iy, 3, 5);
      ctx.fillStyle = trunkCol;
      ctx.fillRect(ix, iy, 1, 4);

      // Tall columnar tapered cypress/poplar silhouette
      for (let row = 0; row < h - 4; row += 2) {
        const t = row / Math.max(1, h - 4);
        const taper = t < 0.25 ? (0.35 + (t / 0.25) * 0.65) : (t > 0.82 ? (1 - (t - 0.82) / 0.18 * 0.45) : 1);
        const span = Math.max(1, Math.round(halfW * taper));
        const ry = topY + row;
        ctx.fillStyle = forestOutline;
        ctx.fillRect(ix - span - 1, ry, span * 2 + 2, 2);
        ctx.fillStyle = darkCol;
        ctx.fillRect(ix, ry, span, 2);
        ctx.fillStyle = midCol;
        ctx.fillRect(ix - span, ry, span + 1, 2);
        if (span >= 2) {
          ctx.fillStyle = lightCol;
          ctx.fillRect(ix - span, ry, Math.max(1, Math.floor(span * 0.5)), 2);
        }
      }
      ctx.fillStyle = forestOutline;
      ctx.fillRect(ix - 1, topY - 2, 2, 3);
    },

    // Spreading Japanese/Korean Maple with Y-forked trunk & wide layered jagged foliage tiers
    drawMapleTree(ctx, cx, cy, r, seed, palette, variant) {
      if (!ctx) return;
      const p = palette || {};
      const vCols = resolveBroadleafVariant(variant || 'mapleRed', seed);
      const outline = p.outline || '#1e1916';
      const trunkCol = p.trunk || '#5c3c28';
      const lean = ((Math.abs(Math.round(seed || 0)) & 1) === 0) ? 1 : -1;
      const ix = Math.round(cx);
      const iy = Math.round(cy);
      const rad = Math.max(7, Math.round(r || 13));

      // Ground shadow
      ctx.globalAlpha = 0.26;
      ctx.fillStyle = '#0c140c';
      ctx.fillRect(ix - Math.floor(rad * 0.9), iy + Math.floor(rad * 0.45), Math.floor(rad * 1.8), 4);
      ctx.globalAlpha = 1;

      // Y-forked spreading trunk
      ctx.fillStyle = outline;
      ctx.fillRect(ix - 2, iy - 1, 4, Math.floor(rad * 0.55) + 3);
      ctx.fillRect(ix - 5, iy - 4, 4, 4);
      ctx.fillRect(ix + 1, iy - 4, 4, 4);
      ctx.fillStyle = trunkCol;
      ctx.fillRect(ix - 1, iy, 2, Math.floor(rad * 0.55) + 1);
      ctx.fillRect(ix - 4, iy - 3, 2, 3);
      ctx.fillRect(ix + 2, iy - 3, 2, 3);

      // 3 wide asymmetric spreading maple foliage bough shelves
      const shelves = [
        { ox: -Math.floor(rad * 0.42) * lean, oy: -2,                       w: Math.floor(rad * 1.15), h: 6 },
        { ox:  Math.floor(rad * 0.36) * lean, oy: -Math.floor(rad * 0.34),  w: Math.floor(rad * 1.25), h: 6 },
        { ox: -Math.floor(rad * 0.08) * lean, oy: -Math.floor(rad * 0.68),  w: Math.floor(rad * 1.05), h: 5 }
      ];
      for (let i = 0; i < shelves.length; i++) {
        const s = shelves[i];
        const sx = ix + s.ox - Math.floor(s.w * 0.5);
        const sy = iy + s.oy - Math.floor(s.h * 0.5);
        ctx.fillStyle = vCols.outline;
        ctx.fillRect(sx - 1, sy, s.w + 2, s.h + 1);
        ctx.fillRect(sx + 2, sy - 1, Math.max(2, s.w - 4), s.h + 2);
        ctx.fillStyle = vCols.dark;
        ctx.fillRect(sx, sy + 2, s.w, s.h - 1);
        ctx.fillStyle = vCols.mid;
        ctx.fillRect(sx + 1, sy, Math.max(2, s.w - 2), s.h - 2);
        ctx.fillStyle = vCols.light;
        ctx.fillRect(sx + 2, sy, Math.max(3, Math.floor(s.w * 0.55)), 2);
        ctx.fillStyle = vCols.rim;
        ctx.fillRect(sx + 3, sy, Math.max(2, Math.floor(s.w * 0.28)), 1);
      }
    },

    // Tall flame/teardrop Ginkgo / Birch silhouette tapering gracefully to a feathered crown
    drawGinkgoTree(ctx, cx, cy, r, seed, palette, variant) {
      if (!ctx) return;
      const p = palette || {};
      const vCols = resolveBroadleafVariant(variant || 'ginkgoYellow', seed);
      const outline = p.outline || '#1e1916';
      const trunkCol = p.trunk || '#5c3c28';
      const ix = Math.round(cx);
      const iy = Math.round(cy);
      const rad = Math.max(6, Math.round(r || 13));
      const canopyH = Math.round(rad * 1.85);
      const topY = iy - canopyH + 3;

      // Ground shadow
      ctx.globalAlpha = 0.26;
      ctx.fillStyle = '#0c140c';
      ctx.fillRect(ix - Math.floor(rad * 0.6), iy + Math.floor(rad * 0.45), Math.floor(rad * 1.2), 3);
      ctx.globalAlpha = 1;

      // Straight slender trunk
      ctx.fillStyle = outline;
      ctx.fillRect(ix - 2, iy, 4, Math.floor(rad * 0.55) + 2);
      ctx.fillStyle = trunkCol;
      ctx.fillRect(ix - 1, iy, 2, Math.floor(rad * 0.55) + 1);

      // Tapered feathery flame/teardrop crown
      for (let row = 0; row < canopyH; row += 2) {
        const t = row / Math.max(1, canopyH);
        const bulge = Math.sin(Math.pow(t, 0.72) * Math.PI);
        const notch = ((row >> 1) % 3 === 0) ? 1 : 0;
        const halfW = Math.max(1, Math.round(rad * 0.72 * bulge) + notch);
        const ry = topY + row;
        ctx.fillStyle = vCols.outline;
        ctx.fillRect(ix - halfW - 1, ry, halfW * 2 + 2, 2);
        ctx.fillStyle = vCols.dark;
        ctx.fillRect(ix, ry, halfW, 2);
        ctx.fillStyle = vCols.mid;
        ctx.fillRect(ix - halfW, ry, halfW + 1, 2);
        if (halfW >= 3) {
          ctx.fillStyle = vCols.light;
          ctx.fillRect(ix - halfW, ry, Math.max(2, Math.floor(halfW * 0.65)), 2);
          if (t < 0.55) {
            ctx.fillStyle = vCols.rim;
            ctx.fillRect(ix - halfW + 1, ry, Math.max(1, Math.floor(halfW * 0.3)), 1);
          }
        }
      }
      ctx.fillStyle = vCols.outline;
      ctx.fillRect(ix - 1, topY - 2, 2, 2);
    },

    drawBroadleaf(ctx, cx, cy, r, seed, palette, variant) {
      if (!ctx) return;
      const p = palette || {};
      const vCols = resolveBroadleafVariant(variant, seed);

      const outline = p.outline || '#1e1916';
      const trunkCol = p.trunk || '#5c3c28';
      const trunkLight = p.trunkLight || '#855c3e';
      const canopyOutline = (variant === 'cherry')
        ? (p.cherryOutline || vCols.outline)
        : (variant === 'mapleRed' || variant === 'ginkgoYellow' || variant === 'autumn')
          ? vCols.outline
          : (p.forestOutline || vCols.outline);
      const darkCol = (variant && variant !== 'auto') ? vCols.dark : (p.broadleafDark || vCols.dark);
      const midCol = (variant && variant !== 'auto') ? vCols.mid : (p.broadleafMid || vCols.mid);
      const lightCol = (variant && variant !== 'auto') ? vCols.light : (p.broadleafLight || vCols.light);
      const rimCol = (variant && variant !== 'auto') ? vCols.rim : (p.broadleafRim || vCols.rim);

      const ix = Math.round(cx);
      const iy = Math.round(cy);
      const rad = Math.max(6, Math.round(r || 13));

      // Ground shadow
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = '#0c140c';
      ctx.fillRect(ix - Math.floor(rad * 0.8), iy + Math.floor(rad * 0.45), Math.floor(rad * 1.6), 4);
      ctx.globalAlpha = 1;

      // Trunk with bark highlight
      ctx.fillStyle = outline;
      ctx.fillRect(ix - 2, iy + 2, 5, Math.floor(rad * 0.55) + 3);
      ctx.fillStyle = trunkCol;
      ctx.fillRect(ix - 1, iy + 2, 3, Math.floor(rad * 0.55) + 1);
      ctx.fillStyle = trunkLight;
      ctx.fillRect(ix - 1, iy + 3, 1, Math.floor(rad * 0.45));

      // Asymmetric 3-slab stepped-pixel canopy (faceted directional lighting)
      const w = Math.floor(rad * 1.65);
      const h = Math.floor(rad * 1.15);
      const lx = ix - Math.floor(w * 0.5);
      const ty = iy - Math.floor(h * 0.85);

      const b0x = lx + 3, b0y = ty,                         b0w = w - 6, b0h = Math.floor(h * 0.42);
      const b1x = lx,     b1y = ty + Math.floor(h * 0.25),  b1w = w,     b1h = Math.floor(h * 0.52);
      const b2x = lx + 2, b2y = ty + Math.floor(h * 0.58),  b2w = w - 4, b2h = Math.floor(h * 0.42);

      // 1. Thin 1px outer silhouette
      ctx.fillStyle = canopyOutline;
      ctx.fillRect(b0x - 1, b0y - 1, b0w + 2, b0h + 2);
      ctx.fillRect(b1x - 1, b1y - 1, b1w + 2, b1h + 2);
      ctx.fillRect(b2x - 1, b2y - 1, b2w + 2, b2h + 2);

      // 2. Shadowed canopy base & right face
      ctx.fillStyle = darkCol;
      ctx.fillRect(b0x, b0y, b0w, b0h);
      ctx.fillRect(b1x, b1y, b1w, b1h);
      ctx.fillRect(b2x, b2y, b2w, b2h);

      // 3. Mid leafy volume shifted upper-left
      ctx.fillStyle = midCol;
      ctx.fillRect(lx + 3, ty, Math.max(2, w - 8), Math.floor(h * 0.72));
      ctx.fillRect(lx, ty + Math.floor(h * 0.25), Math.max(2, w - 4), Math.floor(h * 0.48));

      // 4. Sunlit upper-left foliage cluster
      ctx.fillStyle = lightCol;
      ctx.fillRect(lx + 3, ty + 1, Math.floor(w * 0.56), Math.floor(h * 0.42));
      ctx.fillRect(lx + 1, ty + Math.floor(h * 0.26), Math.floor(w * 0.38), Math.floor(h * 0.28));

      // 5. Crisp angular leaf rim accents & inner shadow notch
      ctx.fillStyle = rimCol;
      ctx.fillRect(lx + 4, ty + 1, Math.max(4, Math.floor(w * 0.28)), 2);
      ctx.fillRect(lx + 2, ty + Math.floor(h * 0.27), 4, 2);
      ctx.fillStyle = darkCol;
      ctx.fillRect(ix + 1, ty + Math.floor(h * 0.35), 3, 2);
    },

    drawPine(ctx, cx, cy, r, seed, palette) {
      if (!ctx) return;
      const p = palette || {};
      const outline = p.outline || '#1e1916';
      const forestOutline = p.forestOutline || '#142414';
      const barkDark = p.pineBark || '#73452e';
      const barkLight = p.pineBarkLight || '#996244';
      const needleDark = p.pineDark || '#1d331c';
      const needleMid = p.pineMid || '#33522b';
      const needleLight = p.pineLight || '#5c7a3b';

      const ix = Math.round(cx);
      const iy = Math.round(cy);
      const rad = Math.max(6, Math.round(r || 13));
      const lean = ((Math.abs(Math.round(seed || 0)) & 1) === 0) ? 1 : -1;

      // Ground shadow
      ctx.globalAlpha = 0.26;
      ctx.fillStyle = '#0c140c';
      ctx.fillRect(ix - Math.floor(rad * 0.7), iy + Math.floor(rad * 0.55), Math.floor(rad * 1.4), 4);
      ctx.globalAlpha = 1;

      // Slender slightly curved reddish-brown pine trunk
      const trunkTop = iy - Math.floor(rad * 0.3);
      const trunkH = Math.floor(rad * 0.95) + 2;
      const midY = trunkTop + Math.floor(trunkH * 0.5);
      ctx.fillStyle = outline;
      ctx.fillRect(ix - 2, trunkTop, 5, Math.floor(trunkH * 0.55));
      ctx.fillRect(ix - 2 + lean, midY, 5, trunkH - Math.floor(trunkH * 0.5));
      ctx.fillStyle = barkDark;
      ctx.fillRect(ix - 1, trunkTop + 1, 3, Math.floor(trunkH * 0.55));
      ctx.fillRect(ix - 1 + lean, midY, 3, Math.max(2, trunkH - Math.floor(trunkH * 0.5) - 2));
      ctx.fillStyle = barkLight;
      ctx.fillRect(ix - 1, trunkTop + 2, 1, Math.floor(trunkH * 0.45));

      // Three airy, flat-topped jagged pine needle shelves
      const pads = [
        { ox: -Math.floor(rad * 0.30) * lean, oy:  0,                       pw: Math.floor(rad * 1.35), ph: 6 },
        { ox:  Math.floor(rad * 0.25) * lean, oy: -Math.floor(rad * 0.38),  pw: Math.floor(rad * 1.15), ph: 6 },
        { ox: -Math.floor(rad * 0.04) * lean, oy: -Math.floor(rad * 0.72),  pw: Math.floor(rad * 0.90), ph: 5 }
      ];
      for (let i = 0; i < pads.length; i++) {
        const pad = pads[i];
        const px = ix + pad.ox - Math.floor(pad.pw * 0.5);
        const py = iy + pad.oy - Math.floor(pad.ph * 0.5);
        ctx.fillStyle = forestOutline;
        ctx.fillRect(px - 1, py, pad.pw + 2, pad.ph + 1);
        ctx.fillRect(px + 2, py - 1, Math.max(2, pad.pw - 4), pad.ph + 2);
        ctx.fillStyle = needleDark;
        ctx.fillRect(px, py + 2, pad.pw, pad.ph - 1);
        ctx.fillStyle = needleMid;
        ctx.fillRect(px + 1, py, Math.max(2, pad.pw - 2), pad.ph - 2);
        ctx.fillStyle = needleLight;
        ctx.fillRect(px + 2, py, Math.max(4, Math.floor(pad.pw * 0.52)), 2);
      }
    },

    drawPalm(ctx, cx, cy, r, seed, palette) {
      if (!ctx) return;
      const p = palette || {};
      const outline = p.outline || '#1e1916';
      const forestOutline = p.forestOutline || '#172916';
      const trunkDark = p.palmTrunkDark || '#6e523a';
      const trunkLight = p.palmTrunkLight || '#9c7858';
      const frondDark = p.palmFrondDark || '#264a26';
      const frondMid = p.palmFrondMid || '#447535';
      const frondLight = p.palmFrondLight || '#73a349';
      const coconutCol = p.coconut || '#523420';

      const ix = Math.round(cx);
      const iy = Math.round(cy);
      const rad = Math.max(8, Math.round(r || 14));
      const sd = Math.abs(Math.round(seed || 0));
      const curveDir = (sd & 1) === 0 ? 1 : -1;
      const trunkH = Math.round(rad * 1.55);
      const baseY = iy + Math.floor(rad * 0.65);

      // Soft ground shadow
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = '#0c140c';
      ctx.fillRect(ix - Math.floor(rad * 0.65), baseY - 1, Math.floor(rad * 1.3), 4);
      ctx.globalAlpha = 1;

      // Segmented curved palm trunk rising to crown
      const segs = 6;
      let crownX = ix;
      let crownY = baseY - trunkH;
      for (let s = 0; s < segs; s++) {
        const frac = s / segs;
        const sx = Math.round(ix + Math.sin(frac * 1.45) * curveDir * (rad * 0.32));
        const sy = Math.round(baseY - frac * trunkH);
        const segH = Math.ceil(trunkH / segs) + 1;
        ctx.fillStyle = outline;
        ctx.fillRect(sx - 2, sy - segH, 5, segH + 1);
        ctx.fillStyle = trunkDark;
        ctx.fillRect(sx - 1, sy - segH + 1, 3, segH - 1);
        ctx.fillStyle = trunkLight;
        ctx.fillRect(sx - 1, sy - segH + 1, 2, 2);
        if (s === segs - 1) {
          crownX = sx;
          crownY = sy - segH;
        }
      }

      // Five stepped arching pixel palm fronds radiating from crown
      const frondSpan = Math.max(7, Math.round(rad * 0.95));
      const frondDirs = [
        { dx: -1,   dy: -0.25, drop: 0.72, lit: true  },
        { dx: -0.7, dy: -0.65, drop: 0.42, lit: true  },
        { dx:  0.1, dy: -0.82, drop: 0.28, lit: true  },
        { dx:  0.8, dy: -0.58, drop: 0.50, lit: false },
        { dx:  1,   dy: -0.18, drop: 0.78, lit: false }
      ];

      for (let f = 0; f < frondDirs.length; f++) {
        const fd = frondDirs[f];
        const steps = 5;
        for (let k = 1; k <= steps; k++) {
          const u = k / steps;
          const fx = Math.round(crownX + fd.dx * frondSpan * u);
          const fy = Math.round(crownY + (fd.dy * u + fd.drop * u * u) * frondSpan);
          const fw = k < steps ? 4 : 3;
          const fh = k < steps ? 3 : 2;
          ctx.fillStyle = forestOutline;
          ctx.fillRect(fx - 1, fy - 1, fw + 2, fh + 2);
          ctx.fillStyle = fd.lit ? frondMid : frondDark;
          ctx.fillRect(fx, fy, fw, fh);
          if (fd.lit && k <= 3) {
            ctx.fillStyle = frondLight;
            ctx.fillRect(fx, fy, fw - 1, 1);
          }
        }
      }

      // Tiny coconuts nestled beneath crown
      ctx.fillStyle = outline;
      ctx.fillRect(crownX - 3, crownY + 1, 6, 4);
      ctx.fillStyle = coconutCol;
      ctx.fillRect(crownX - 2, crownY + 2, 2, 2);
      ctx.fillRect(crownX + 1, crownY + 2, 2, 2);
    },

    drawRoadsideTree(ctx, cx, cy, r, opts) {
      if (!ctx) return;
      const DrawUtils = PixelCity.DrawUtils;
      const o = opts || {};
      const ix = Math.round(cx);
      const iy = Math.round(cy);
      const rad = Math.max(4, Math.round(r || 7));
      const sd = Math.abs(Math.round(o.seed || ix));
      const outline = o.outline || '#1e1916';
      const trunkCol = o.trunkCol || '#5c3c28';
      const midCol = o.midCol || ((sd & 1) === 0 ? '#8fa349' : '#b8a04b');
      const lightCol = o.lightCol || '#dec86a';

      // Optional compact stone tree pit at base
      if (o.withPit) {
        ctx.fillStyle = '#5c5349';
        ctx.fillRect(ix - 4, iy + 6, 9, 3);
      }

      // Trunk + crisp stepped foliage cluster
      ctx.fillStyle = outline;
      ctx.fillRect(ix - 1, iy + 2, 3, 6);
      ctx.fillStyle = trunkCol;
      ctx.fillRect(ix, iy + 2, 1, 5);

      ctx.fillStyle = outline;
      DrawUtils.fillPixelDisc(ctx, ix, iy - 2, rad);
      ctx.fillStyle = midCol;
      DrawUtils.fillPixelDisc(ctx, ix, iy - 3, Math.max(2, rad - 2));
      ctx.fillStyle = lightCol;
      ctx.fillRect(ix - Math.max(2, Math.floor(rad * 0.35)), iy - rad + 1, Math.max(3, Math.floor(rad * 0.6)), 2);
    },

    scatterCluster(ctx, rx, ry, rw, rh, count, opts, regionMask) {
      if (!ctx || !count || count <= 0 || rw <= 0 || rh <= 0) return;
      const MathUtils = PixelCity.MathUtils;
      const o = opts || {};
      const speciesMix = (o.speciesMix && o.speciesMix.length > 0) ? o.speciesMix : DEFAULT_SPECIES_MIX;
      const minR = typeof o.minRadius === 'number' ? o.minRadius : 11;
      const maxR = typeof o.maxRadius === 'number' ? o.maxRadius : 21;
      const spanR = Math.max(1, maxR - minR + 1);
      const seedOff = typeof o.seed === 'number' ? o.seed : 0;
      const densityScale = typeof o.densityScale === 'number' ? o.densityScale : 1.0;
      const palette = o.palette || null;
      const blockedTags = o.blockedTags || DEFAULT_BLOCKED_TAGS;
      const guardFn = typeof o.guardFn === 'function' ? o.guardFn : null;

      const adjCount = Math.max(1, Math.round(count * densityScale));
      const trees = [];

      for (let i = 0; i < adjCount; i++) {
        const cx = Math.round(rx + Math.floor(MathUtils.hash2D(i * 3 + seedOff, rx + ry) * rw));
        const cy = Math.round(ry + Math.floor(MathUtils.hash2D(i * 7 + seedOff, ry + rw) * rh));

        if (regionMask && (regionMask.getCompiled && regionMask.getCompiled() ? regionMask.compiledIsBlocked(cx, cy, blockedTags) : regionMask.isBlocked(cx, cy, blockedTags))) continue;
        if (guardFn && !guardFn(cx, cy)) continue;

        const rad = minR + Math.floor(MathUtils.hash2D(i * 11 + seedOff, cx) * spanR);
        const species = speciesMix[i % speciesMix.length];
        trees.push({ cx: cx, cy: cy, rad: rad, species: species, seed: i * 19 + Math.round(rx) + seedOff });
      }

      // Back-to-front painter's sort by Y base coordinate
      trees.sort(function (a, b) { return a.cy - b.cy; });

      for (let i = 0; i < trees.length; i++) {
        const t = trees[i];
        if (t.species === 'conifer') {
          this.drawConifer(ctx, t.cx, t.cy, t.rad, t.seed, palette);
        } else if (t.species === 'pine') {
          this.drawPine(ctx, t.cx, t.cy, t.rad, t.seed, palette);
        } else if (t.species === 'palm') {
          this.drawPalm(ctx, t.cx, t.cy, t.rad, t.seed, palette);
        } else if (t.species === 'cherry' || t.species === 'autumn' || t.species === 'olive' || t.species === 'green') {
          this.drawBroadleaf(ctx, t.cx, t.cy, t.rad, t.seed, palette, t.species);
        } else if (t.species === 'roadside') {
          this.drawRoadsideTree(ctx, t.cx, t.cy, Math.max(5, Math.floor(t.rad * 0.6)), palette);
        } else {
          this.drawBroadleaf(ctx, t.cx, t.cy, t.rad, t.seed, palette, 'auto');
        }
      }
    }
  };

  PixelCity.FoliageKit = FoliageKit;
})(window);
