/* ==========================================================================
   PixelCity Engine — kits/arch-kit.js (City-Agnostic)
   High-Detail 16-Bit Skylines, 4-Pass Commercial Buildings, Residential Houses,
   Apartment Blocks, Multi-Style Bridges, Street Stalls & Street Furniture Kit
   ========================================================================== */
(function (global) {
  'use strict';

  const PixelCity = global.PixelCity = global.PixelCity || {};

  // Compact 3x5 micro-glyphs for narrow commercial signboards (fallback when PixelFont is wider)
  const MICRO_FONT = {
    A: ['010', '101', '111', '101', '101'],
    B: ['110', '101', '110', '101', '110'],
    C: ['111', '100', '100', '100', '111'],
    D: ['110', '101', '101', '101', '110'],
    E: ['111', '100', '110', '100', '111'],
    F: ['111', '100', '110', '100', '100'],
    G: ['111', '100', '101', '101', '111'],
    H: ['101', '101', '111', '101', '101'],
    I: ['111', '010', '010', '010', '111'],
    J: ['001', '001', '001', '101', '111'],
    K: ['101', '101', '110', '101', '101'],
    L: ['100', '100', '100', '100', '111'],
    M: ['101', '111', '101', '101', '101'],
    N: ['111', '101', '101', '101', '101'],
    O: ['111', '101', '101', '101', '111'],
    P: ['111', '101', '111', '100', '100'],
    Q: ['111', '101', '101', '111', '001'],
    R: ['110', '101', '110', '101', '101'],
    S: ['111', '100', '111', '001', '111'],
    T: ['111', '010', '010', '010', '010'],
    U: ['101', '101', '101', '101', '111'],
    V: ['101', '101', '101', '101', '010'],
    W: ['101', '101', '101', '111', '101'],
    X: ['101', '101', '010', '101', '101'],
    Y: ['101', '101', '010', '010', '010'],
    Z: ['111', '001', '010', '100', '111'],
    '2': ['111', '001', '111', '100', '111'],
    '4': ['101', '101', '111', '001', '001'],
    '-': ['000', '000', '111', '000', '000'],
    ' ': ['00', '00', '00', '00', '00']
  };

  function drawMicroText(ctx, text, x, y, col) {
    if (!text) return;
    let cx = Math.round(x);
    const cy = Math.round(y);
    const str = String(text).toUpperCase();
    ctx.fillStyle = col;
    for (let i = 0; i < str.length; i++) {
      const g = MICRO_FONT[str[i]];
      if (!g) { cx += 3; continue; }
      const gw = g[0].length;
      for (let r = 0; r < 5; r++) {
        const row = g[r];
        for (let c = 0; c < gw; c++) {
          if (row[c] === '1') ctx.fillRect(cx + c, cy + r, 1, 1);
        }
      }
      cx += gw + 1;
    }
  }

  function measureMicroText(text) {
    if (!text) return 0;
    const str = String(text).toUpperCase();
    let w = 0;
    for (let i = 0; i < str.length; i++) {
      const g = MICRO_FONT[str[i]];
      w += (g ? g[0].length : 2) + 1;
    }
    return Math.max(0, w - 1);
  }

  function drawMiniPlanter(ctx, x, y, outline) {
    ctx.fillStyle = outline;
    ctx.fillRect(x, y - 5, 6, 6);
    ctx.fillStyle = '#8f4230';
    ctx.fillRect(x + 1, y - 3, 4, 3);
    ctx.fillStyle = '#b55c45';
    ctx.fillRect(x + 1, y - 3, 4, 1);
    ctx.fillStyle = '#243c1e';
    ctx.fillRect(x, y - 7, 6, 4);
    ctx.fillStyle = '#5a7837';
    ctx.fillRect(x + 1, y - 8, 4, 3);
    ctx.fillStyle = '#8da352';
    ctx.fillRect(x + 1, y - 8, 2, 1);
  }

  const ArchKit = {
    drawMicroText: drawMicroText,
    measureMicroText: measureMicroText,

    drawDistantSkyline(ctx, opts) {
      if (!ctx) return;
      const MathUtils = PixelCity.MathUtils;
      const o = opts || {};
      const x0 = typeof o.x0 === 'number' ? Math.round(o.x0) : 0;
      const x1 = typeof o.x1 === 'number' ? Math.round(o.x1) : 800;
      const step = Math.max(4, Math.round(o.step || 8));
      const baseY = typeof o.baseY === 'number' ? Math.round(o.baseY) : 225;
      const minH = typeof o.minH === 'number' ? o.minH : 8;
      const maxH = typeof o.maxH === 'number' ? o.maxH : 38;
      const rangeH = Math.max(2, maxH - minH);
      const seed = typeof o.seed === 'number' ? o.seed : 201;
      const shadeCol = o.shadeCol || '#8b9188';
      const litCol = o.litCol || '#aeb3a6';
      const rimCol = o.rimCol || '#c9ccbe';
      const palettes = (o.palettes && o.palettes.length > 0) ? o.palettes : null;
      const windowCol = o.windowCol || '#f2d99b';
      const coolWinCol = o.coolWinCol || '#9ec2c0';
      const windowProb = typeof o.windowProb === 'number' ? o.windowProb : 0.56;

      for (let x = x0; x < x1; x += step) {
        const r = MathUtils.hash2D(x * 3, seed);
        const h = Math.floor(minH + r * r * rangeH);
        const w = Math.max(5, step - 2 + (Math.abs(x) % Math.max(2, Math.floor(step * 0.65))));
        const y = baseY - h;

        let bShade = shadeCol;
        let bLit = litCol;
        let bRim = rimCol;
        if (palettes) {
          const pIdx = Math.floor(MathUtils.hash2D(x * 13 + 7, seed + 31) * palettes.length) % palettes.length;
          const bp = palettes[pIdx];
          if (bp) {
            bShade = bp.shade || shadeCol;
            bLit = bp.lit || litCol;
            bRim = bp.rim || rimCol;
          }
        }

        // Shaded full volume + sunlit left face + crisp 1px rim highlight
        ctx.fillStyle = bShade;
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = bLit;
        ctx.fillRect(x, y, Math.max(2, w - 2), h);
        ctx.fillStyle = bRim;
        ctx.fillRect(x, y, 1, h);
        ctx.fillRect(x, y, Math.max(2, w - 2), 1);

        // Stepped mechanical crown or spire on taller towers
        const crownRoll = MathUtils.hash2D(x * 11, seed + 5);
        if (h > 22 && w >= 6) {
          if (crownRoll > 0.65) {
            ctx.fillStyle = bShade;
            ctx.fillRect(x + 1, y - 3, Math.max(3, w - 3), 3);
            ctx.fillStyle = bLit;
            ctx.fillRect(x + 1, y - 3, Math.max(2, w - 4), 3);
            ctx.fillStyle = bRim;
            ctx.fillRect(x + Math.floor(w * 0.5), y - 7, 1, 4);
          } else if (crownRoll > 0.35) {
            ctx.fillStyle = bShade;
            ctx.fillRect(x + 1, y - 2, Math.max(2, w - 3), 2);
          }
        }

        // Subtle horizontal floor bands & clustered warm/cool sunlit windows
        for (let wy = y + 3; wy < baseY - 3; wy += 4) {
          ctx.fillStyle = bShade;
          ctx.globalAlpha = 0.38;
          ctx.fillRect(x + 1, wy + 2, Math.max(2, w - 3), 1);
          ctx.globalAlpha = 1;

          for (let wx = x + 1; wx < x + w - 2; wx += 2) {
            const wh = MathUtils.hash2D(wx * 7 + 5, wy * 3 + seed);
            if (wh < windowProb * 0.48) {
              ctx.fillStyle = windowCol;
              ctx.fillRect(wx, wy, 1, 1);
            } else if (wh > 0.88) {
              ctx.fillStyle = coolWinCol;
              ctx.fillRect(wx, wy, 1, 1);
            }
          }
        }
      }
    },

    drawCommercialBuilding(ctx, spec) {
      if (!ctx || !spec) return;
      const MathUtils = PixelCity.MathUtils;
      const x = Math.round(spec.x);
      const baseY = Math.round(spec.baseY);
      const w = Math.max(16, Math.round(spec.w));
      const h = Math.max(20, Math.round(spec.h));
      const ty = baseY - h;
      const sideW = Math.max(5, Math.floor(w * 0.22));
      const frontW = w - sideW;

      const outline = spec.outline || '#16110e';
      const wall = spec.wall || '#c7b8a1';
      const shade = spec.shade || '#857a6b';
      const roof = spec.roof || '#45545c';
      const rimCol = spec.rimCol || '#dfd0b8';
      const windowCol = spec.windowCol || '#fae09e';
      const glassCol = spec.glassCol || '#6e9fa1';
      const doorCol = spec.doorCol || '#334d54';
      const sign1 = spec.sign1 || null;
      const sign2 = spec.sign2 || null;
      const isGlass = !!spec.isGlass;
      const rooftopBillboard = spec.rooftopBillboard !== undefined ? !!spec.rooftopBillboard : (!!sign1 && !spec.pergola);
      const label = spec.label || null;

      // Ground ambient cast shadow
      ctx.globalAlpha = 0.26;
      ctx.fillStyle = '#140e0a';
      ctx.fillRect(x - 1, baseY - 1, w + 4, 4);
      ctx.globalAlpha = 1;

      // ------------------------------------------------------------------
      // PASS 1: 3/4 Building Mass, Parapet Cap & Corner Seam
      // ------------------------------------------------------------------
      ctx.fillStyle = outline;
      ctx.fillRect(x - 1, ty - 1, w + 2, h + 1);
      ctx.fillStyle = wall;
      ctx.fillRect(x, ty + 4, frontW, h - 4);
      ctx.fillStyle = shade;
      ctx.fillRect(x + frontW, ty + 4, sideW, h - 4);
      // Deeper vertical crease between lit front and shaded 3/4 side
      ctx.fillStyle = outline;
      ctx.globalAlpha = 0.32;
      ctx.fillRect(x + frontW, ty + 4, 1, h - 4);
      ctx.globalAlpha = 1;

      // Stepped parapet roof & dentil coping
      ctx.fillStyle = roof;
      ctx.fillRect(x, ty, w, 5);
      ctx.fillStyle = rimCol;
      ctx.fillRect(x, ty, frontW, 1);
      ctx.fillStyle = outline;
      ctx.globalAlpha = 0.35;
      ctx.fillRect(x, ty + 5, frontW, 1); // under-parapet cast shadow
      ctx.globalAlpha = 1;
      for (let dx = x + 2; dx < x + frontW - 2; dx += 4) {
        ctx.fillStyle = rimCol;
        ctx.fillRect(dx, ty + 2, 2, 2);
      }

      // ------------------------------------------------------------------
      // PASS 2: Wall Masonry Texture / Curtain-Wall Grid, Quoins & Cornices
      // ------------------------------------------------------------------
      if (!isGlass) {
        // Running-bond brick / stone ashlar texture
        for (let by = ty + 6; by < baseY - 12; by += 3) {
          ctx.fillStyle = shade;
          ctx.globalAlpha = 0.28;
          ctx.fillRect(x + 1, by + 2, frontW - 2, 1);
          const shift = ((by - ty) % 6 === 0) ? 0 : 3;
          for (let bx = x + 1 + shift; bx < x + frontW - 2; bx += 6) {
            const v = MathUtils.hash2D(bx * 3, by * 5);
            if (v > 0.66) {
              ctx.fillStyle = rimCol;
              ctx.globalAlpha = 0.22;
              ctx.fillRect(bx, by, 4, 2);
            } else if (v < 0.28) {
              ctx.fillStyle = outline;
              ctx.globalAlpha = 0.16;
              ctx.fillRect(bx, by, 4, 2);
            }
          }
        }
        ctx.globalAlpha = 1;

        // Subtle sunlit corner stone quoins on left edge
        if (frontW >= 22) {
          for (let qy = ty + 7; qy < baseY - 13; qy += 6) {
            const qw = ((qy - ty) % 12 === 0) ? 3 : 2;
            ctx.fillStyle = rimCol;
            ctx.globalAlpha = 0.55;
            ctx.fillRect(x, qy, qw, 4);
            ctx.fillStyle = shade;
            ctx.globalAlpha = 0.55;
            ctx.fillRect(x, qy + 4, qw, 1);
          }
          ctx.globalAlpha = 1;
        }
      }

      // Shaded 3/4 side wall horizontal courses + vertical drainpipe + small side windows
      ctx.fillStyle = outline;
      ctx.globalAlpha = 0.24;
      for (let sy = ty + 9; sy < baseY - 4; sy += 5) {
        ctx.fillRect(x + frontW + 1, sy, sideW - 2, 1);
      }
      ctx.globalAlpha = 1;
      if (sideW >= 6) {
        ctx.fillStyle = '#2a363b';
        ctx.fillRect(x + frontW + 1, ty + 5, 1, h - 6); // drainpipe
        for (let sy = ty + 14; sy < baseY - 16; sy += 12) {
          ctx.fillStyle = '#1f1814';
          ctx.fillRect(x + frontW + 3, sy, Math.max(2, sideW - 5), 5);
          ctx.fillStyle = ((sy + x) % 24 === 0) ? windowCol : '#456b73';
          ctx.fillRect(x + frontW + 3, sy + 1, Math.max(1, sideW - 6), 3);
        }
      }

      // Granite 1F base plinth
      ctx.fillStyle = '#7c7062';
      ctx.fillRect(x, baseY - 3, frontW, 3);
      ctx.fillStyle = '#524940';
      ctx.fillRect(x + frontW, baseY - 3, sideW, 3);

      // ------------------------------------------------------------------
      // PASS 3: Layered Interior Windows, Floor Cornices, Awning & Signboard
      // ------------------------------------------------------------------
      const winStartY = sign1 ? ty + 16 : ty + 10;
      const floorStep = 10;

      if (isGlass) {
        for (let wy = winStartY; wy < baseY - 15; wy += floorStep) {
          const bandW = Math.max(4, frontW - 4);
          // Recessed dark frame & sunlit sill ledge
          ctx.fillStyle = '#223138';
          ctx.fillRect(x + 2, wy, bandW, 7);
          // Teal glass base + warm interior lower half
          ctx.fillStyle = '#385861';
          ctx.fillRect(x + 3, wy + 1, bandW - 2, 2);
          ctx.fillStyle = glassCol;
          ctx.fillRect(x + 3, wy + 3, bandW - 2, 3);
          // Warm interior office glow & tiny lamp/desk hints
          for (let wx = x + 4; wx < x + frontW - 5; wx += 7) {
            const lit = MathUtils.hash2D(wx * 5, wy * 7) > 0.22;
            if (lit) {
              ctx.fillStyle = '#e0a958';
              ctx.fillRect(wx, wy + 3, 5, 3);
              ctx.fillStyle = windowCol;
              ctx.fillRect(wx + 1, wy + 4, 3, 2);
              ctx.fillStyle = '#fff8de';
              ctx.fillRect(wx + 2, wy + 2, 1, 1); // ceiling pendant light
            }
            // Mullion divider
            ctx.fillStyle = '#25353b';
            ctx.fillRect(wx + 5, wy + 1, 1, 5);
          }
          // Diagonal 1px specular sheen
          ctx.fillStyle = '#fff8de';
          ctx.fillRect(x + 4, wy + 1, 2, 1);
          ctx.fillRect(x + 5, wy + 2, 1, 1);
          // Crisp spandrel ledge highlight
          ctx.fillStyle = rimCol;
          ctx.fillRect(x + 1, wy + 7, frontW - 2, 1);
        }
      } else {
        for (let wy = winStartY; wy < baseY - 15; wy += floorStep) {
          // Subtle protruding floor cornice bar
          if (wy > winStartY) {
            ctx.fillStyle = rimCol;
            ctx.fillRect(x, wy - 3, frontW, 1);
            ctx.fillStyle = shade;
            ctx.fillRect(x, wy - 2, frontW, 1);
          }
          for (let wx = x + 4; wx < x + frontW - 7; wx += 9) {
            // Stone lintel & protruding sill
            ctx.fillStyle = rimCol;
            ctx.fillRect(wx - 1, wy - 1, 8, 1);
            // Dark timber frame
            ctx.fillStyle = '#241c18';
            ctx.fillRect(wx, wy, 7, 7);
            // Interior top shadow + warm amber room glow
            ctx.fillStyle = '#5c4232';
            ctx.fillRect(wx + 1, wy + 1, 5, 2);
            const lit = MathUtils.hash2D(wx * 11, wy * 13) > 0.16;
            ctx.fillStyle = lit ? windowCol : '#456b73';
            ctx.fillRect(wx + 1, wy + 3, 5, 3);
            if (lit) {
              // Tiny pendant bulb & interior desk/bookshelf silhouette
              ctx.fillStyle = '#fff8de';
              ctx.fillRect(wx + 3, wy + 2, 1, 1);
              ctx.fillStyle = '#7a5038';
              ctx.fillRect(wx + 1, wy + 5, 2, 1);
            }
            // Center mullion + diagonal glass specular dot
            ctx.fillStyle = '#3b2418';
            ctx.fillRect(wx + 3, wy + 1, 1, 5);
            ctx.fillStyle = '#fff8de';
            ctx.fillRect(wx + 1, wy + 1, 1, 1);
            // Sunlit window sill
            ctx.fillStyle = rimCol;
            ctx.fillRect(wx - 1, wy + 7, 8, 1);
          }
        }
      }

      // Optional 2F wrought-iron balcony railing & flower tufts
      if (spec.balcony && frontW >= 24 && h >= 44) {
        const by = baseY - 22;
        ctx.fillStyle = rimCol;
        ctx.fillRect(x + 2, by, frontW - 4, 1);
        ctx.fillStyle = outline;
        ctx.fillRect(x + 2, by + 1, frontW - 4, 1);
        ctx.fillRect(x + 2, by + 4, frontW - 4, 1);
        for (let rx = x + 3; rx < x + frontW - 3; rx += 3) {
          ctx.fillStyle = '#26343b';
          ctx.fillRect(rx, by + 1, 1, 4);
        }
        // Small balcony greenery specks
        ctx.fillStyle = '#3a5429';
        ctx.fillRect(x + 5, by + 2, 5, 2);
        ctx.fillStyle = '#8da352';
        ctx.fillRect(x + 6, by + 1, 3, 1);
      }

      // Floor-divider cornice above ground storefront
      if (frontW >= 14) {
        ctx.fillStyle = outline;
        ctx.fillRect(x - 1, baseY - 16, frontW + 2, 2);
        ctx.fillStyle = rimCol;
        ctx.fillRect(x, baseY - 16, frontW, 1);
      }

      // Recessed ground-floor showcase window, interior counter & glass entrance door
      if (frontW >= 14) {
        const sfW = frontW - 4;
        ctx.fillStyle = '#1f1814';
        ctx.fillRect(x + 2, baseY - 14, sfW, 13);
        // Left showcase window with interior depth (ceiling, pendant lamps, counter)
        const doorW = Math.min(8, Math.max(5, Math.floor(sfW * 0.28)));
        const winW = Math.max(4, sfW - doorW - 3);
        ctx.fillStyle = '#4f3828';
        ctx.fillRect(x + 3, baseY - 13, winW, 3); // ceiling shadow
        ctx.fillStyle = '#ffe5a3';
        ctx.fillRect(x + 3, baseY - 10, winW, 7); // warm glowing interior
        // Tiny hanging pendant lamps inside storefront
        ctx.fillStyle = '#fff8de';
        for (let lx = x + 5; lx < x + 2 + winW; lx += 5) {
          ctx.fillRect(lx, baseY - 11, 2, 1);
        }
        // Interior shop counter & colorful merchandise dots
        ctx.fillStyle = '#7a5038';
        ctx.fillRect(x + 3, baseY - 5, winW, 3);
        ctx.fillStyle = '#bd4e3a';
        ctx.fillRect(x + 5, baseY - 6, 3, 1);
        if (winW > 10) {
          ctx.fillStyle = '#456b73';
          ctx.fillRect(x + 10, baseY - 6, 3, 1);
        }
        // Glass specular highlight + vertical mullion
        ctx.fillStyle = '#fff8de';
        ctx.fillRect(x + 4, baseY - 10, 2, 1);
        ctx.fillRect(x + 5, baseY - 9, 1, 1);
        if (winW > 12) {
          ctx.fillStyle = '#3b2418';
          ctx.fillRect(x + 3 + Math.floor(winW * 0.5), baseY - 13, 1, 11);
        }
        // Entrance glass door with brass handle
        const dx = x + 4 + winW;
        ctx.fillStyle = doorCol;
        ctx.fillRect(dx, baseY - 13, doorW, 12);
        ctx.fillStyle = '#8cc4c2';
        ctx.fillRect(dx + 1, baseY - 12, Math.max(2, doorW - 2), 6);
        ctx.fillStyle = '#fae09e';
        ctx.fillRect(dx + 1, baseY - 8, Math.max(2, doorW - 2), 3);
        ctx.fillStyle = '#e3b664';
        ctx.fillRect(dx + doorW - 2, baseY - 6, 1, 2); // brass handle
      }

      // 3D Scalloped Striped Shop Awning + Drop Shadow
      const awningCols = spec.awningCols || (!isGlass && frontW >= 20 ? ['#bd4e3a', '#f5e1be'] : null);
      if (awningCols && awningCols.length > 0 && frontW >= 16) {
        const aw0 = awningCols[0];
        const aw1 = awningCols[1] || '#f5e1be';
        const awW = frontW - 2;
        const ay = baseY - 15;
        // Cast shadow falling onto storefront glass below
        ctx.fillStyle = outline;
        ctx.globalAlpha = 0.45;
        ctx.fillRect(x + 2, ay + 4, awW - 2, 2);
        ctx.globalAlpha = 1;
        // Awning border & alternating sunlit stripes
        ctx.fillStyle = outline;
        ctx.fillRect(x, ay - 1, awW + 2, 5);
        for (let ax = 0; ax < awW; ax += 3) {
          const sw = Math.min(3, awW - ax);
          const col = (((ax / 3) | 0) & 1) === 0 ? aw0 : aw1;
          ctx.fillStyle = col;
          ctx.fillRect(x + 1 + ax, ay, sw, 3);
          // Scallop notch
          ctx.fillStyle = outline;
          ctx.fillRect(x + 1 + ax, ay + 3, 1, 1);
        }
      }

      // Framed Horizontal Facade Signboard (with crisp 5px Pixel Text & clean dark padding)
      if (sign1 && frontW >= 14) {
        const signW = frontW - 4;
        const sy = ty + 6;
        const tw = label ? measureMicroText(label) : 999;
        const hasLabel = !!(label && tw <= signW - 4);
        const signH = hasLabel ? 9 : 7;
        ctx.fillStyle = outline;
        ctx.fillRect(x + 2, sy, signW, signH);
        ctx.fillStyle = '#182228';
        ctx.fillRect(x + 3, sy + 1, signW - 2, signH - 2);
        if (hasLabel) {
          ctx.fillStyle = sign1;
          ctx.fillRect(x + 3, sy + 1, signW - 2, 1);
          ctx.fillRect(x + 3, sy + signH - 2, signW - 2, 1);
          const tx = x + 2 + Math.floor((signW - tw) * 0.5);
          drawMicroText(ctx, label, tx, sy + 2, '#fff8de');
        } else {
          ctx.fillStyle = sign1;
          ctx.fillRect(x + 4, sy + 2, signW - 4, 3);
          ctx.fillStyle = '#fff8de';
          for (let lx = x + 6; lx < x + frontW - 6; lx += 4) {
            ctx.fillRect(lx, sy + 3, 2, 1);
          }
        }
        // Gooseneck spotlight specks above signboard
        ctx.fillStyle = '#ffe08f';
        ctx.fillRect(x + 6, sy - 1, 2, 1);
        if (signW > 20) ctx.fillRect(x + frontW - 9, sy - 1, 2, 1);
      }

      // ------------------------------------------------------------------
      // PASS 4: Rooftop Structures (Pergola/Lights, Billboard, HVAC) & Micro Props
      // ------------------------------------------------------------------
      if (spec.pergola && frontW >= 22) {
        const pw = frontW - 6;
        ctx.fillStyle = outline;
        ctx.fillRect(x + 3, ty - 7, pw, 2);
        ctx.fillRect(x + 4, ty - 6, 2, 6);
        ctx.fillRect(x + 1 + pw, ty - 6, 2, 6);
        ctx.fillStyle = '#7a5038';
        ctx.fillRect(x + 4, ty - 6, pw - 2, 1);
        // Hanging Edison string lights under rooftop pergola
        for (let lx = x + 6; lx < x + 2 + pw; lx += 4) {
          ctx.fillStyle = (lx % 8 === 0) ? '#fff8de' : '#ffe08f';
          ctx.fillRect(lx, ty - 4 + ((lx >> 2) & 1), 2, 1);
        }
        // Tiny rooftop bushes
        ctx.fillStyle = '#3a5429';
        ctx.fillRect(x + 6, ty - 2, 4, 2);
        ctx.fillStyle = '#8da352';
        ctx.fillRect(x + 7, ty - 3, 2, 1);
      } else if (rooftopBillboard && frontW >= 18) {
        const bbW = Math.max(10, frontW - 10);
        // Support legs
        ctx.fillStyle = outline;
        ctx.fillRect(x + 6, ty - 2, 1, 2);
        ctx.fillRect(x + 2 + bbW, ty - 2, 1, 2);
        // Billboard frame & lit face
        ctx.fillStyle = outline;
        ctx.fillRect(x + 3, ty - 8, bbW + 2, 7);
        ctx.fillStyle = sign1 || windowCol;
        ctx.fillRect(x + 4, ty - 7, bbW, 5);
        ctx.fillStyle = '#fff8de';
        ctx.fillRect(x + 6, ty - 5, Math.max(4, bbW - 6), 1);
        ctx.fillRect(x + 6, ty - 3, Math.max(3, bbW - 10), 1);
      } else if (frontW >= 16) {
        // Compact rooftop stair penthouse + HVAC unit with fan grille
        ctx.fillStyle = outline;
        ctx.fillRect(x + 3, ty - 6, 11, 6);
        ctx.fillStyle = '#4a5a61';
        ctx.fillRect(x + 4, ty - 5, 9, 5);
        ctx.fillStyle = '#9aa8ab';
        ctx.fillRect(x + 4, ty - 5, 9, 1);
        ctx.fillStyle = '#1f282b';
        ctx.fillRect(x + 6, ty - 4, 3, 3);
      }

      // Rooftop AC outdoor unit on right half of roof
      if (frontW >= 26) {
        const acX = x + frontW - 10;
        ctx.fillStyle = outline;
        ctx.fillRect(acX, ty - 5, 9, 5);
        ctx.fillStyle = '#cfc6b6';
        ctx.fillRect(acX + 1, ty - 4, 7, 4);
        ctx.fillStyle = '#2a363b';
        ctx.fillRect(acX + 2, ty - 3, 3, 2); // fan grille
      }

      // Street-level planters flanking storefront
      if (spec.planters !== false && frontW >= 26) {
        drawMiniPlanter(ctx, x - 1, baseY, outline);
        drawMiniPlanter(ctx, x + frontW - 5, baseY, outline);
      }

      // Protruding Vertical Neon Blade Sign on iron mounting brackets
      if (sign2) {
        const bladeH = Math.min(24, Math.max(12, h - 16));
        const isRight = spec.bladeSide === 'right';
        const bladeX = isRight ? x + w + 1 : x - 8;
        const bracketX = isRight ? x + w - 1 : x - 2;
        ctx.fillStyle = outline;
        ctx.fillRect(bracketX, ty + 12, 3, 1);
        ctx.fillRect(bracketX, ty + 7 + bladeH, 3, 1);
        ctx.fillStyle = outline;
        ctx.fillRect(bladeX, ty + 9, 7, bladeH);
        ctx.fillStyle = '#1f1814';
        ctx.fillRect(bladeX + 1, ty + 10, 5, bladeH - 2);
        ctx.fillStyle = sign2;
        ctx.fillRect(bladeX + 1, ty + 10, 5, bladeH - 2);
        ctx.fillStyle = '#fff8de';
        ctx.fillRect(bladeX + 1, ty + 10, 1, bladeH - 2);
        ctx.fillStyle = '#1f1814';
        for (let ly = ty + 12; ly < ty + 9 + bladeH - 3; ly += 4) {
          ctx.fillRect(bladeX + 2, ly, 3, 2);
        }
      }
    },

    drawResidentialHouse(ctx, spec) {
      if (!ctx || !spec) return;
      const DrawUtils = PixelCity.DrawUtils;
      const MathUtils = PixelCity.MathUtils;
      const x = Math.round(spec.x);
      const baseY = Math.round(spec.baseY);
      const w = Math.max(12, Math.round(spec.w));
      const h = Math.max(14, Math.round(spec.h));
      const ty = baseY - h;
      const sw = Math.max(3, Math.floor(w * 0.24));
      const fw = w - sw;

      const outline = spec.outline || '#16110e';
      const wall = spec.wall || '#c7b59b';
      const shade = spec.shade || '#877a68';
      const roof = spec.roof || '#4e6948';
      const rimCol = spec.rimCol || '#dfd2be';
      const windowWarm = spec.windowWarm || '#fae09e';
      const windowCool = spec.windowCool || '#9ec2c0';
      const doorCol = spec.doorCol || '#e0a656';
      const style = spec.style || 'flat';

      // Subtle ground cast shadow
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = '#140e0a';
      ctx.fillRect(x, baseY - 1, w + 2, 3);
      ctx.globalAlpha = 1;

      // Body outline + sunlit front + shaded 3/4 right face
      ctx.fillStyle = outline;
      ctx.fillRect(x - 1, ty - 1, w + 2, h + 1);
      ctx.fillStyle = wall;
      ctx.fillRect(x, ty + 4, fw, h - 4);
      ctx.fillStyle = shade;
      ctx.fillRect(x + fw, ty + 4, sw, h - 4);

      // Subtle brick / masonry horizontal courses
      ctx.fillStyle = shade;
      ctx.globalAlpha = 0.28;
      for (let by = ty + 6; by < baseY - 2; by += 3) {
        ctx.fillRect(x + 1, by, fw - 2, 1);
      }
      ctx.globalAlpha = 1;

      // Stone base plinth
      ctx.fillStyle = '#7c7062';
      ctx.fillRect(x, baseY - 2, fw, 2);

      // Roof treatment with eaves shadow & tile ridge detail
      if (style === 'gable') {
        const peakX = x + Math.floor(w * 0.5);
        ctx.fillStyle = outline;
        DrawUtils.fillPoly(ctx, [[x - 2, ty + 5], [peakX, ty - 5], [x + w + 2, ty + 5]]);
        ctx.fillStyle = roof;
        DrawUtils.fillPoly(ctx, [[x - 1, ty + 5], [peakX, ty - 4], [x + w + 1, ty + 5]]);
        // Sunlit left roof slope highlight + tile ribs
        ctx.fillStyle = rimCol;
        ctx.globalAlpha = 0.24;
        DrawUtils.fillPoly(ctx, [[x, ty + 4], [peakX, ty - 3], [peakX, ty + 4]]);
        ctx.globalAlpha = 1;
        // Eaves cast shadow
        ctx.fillStyle = outline;
        ctx.globalAlpha = 0.35;
        ctx.fillRect(x, ty + 5, w, 1);
        ctx.globalAlpha = 1;
      } else if (style === 'mansard') {
        ctx.fillStyle = outline;
        DrawUtils.fillPoly(ctx, [[x - 1, ty + 5], [x + 3, ty - 5], [x + w - 3, ty - 5], [x + w + 1, ty + 5]]);
        ctx.fillStyle = roof;
        DrawUtils.fillPoly(ctx, [[x, ty + 4], [x + 4, ty - 4], [x + w - 4, ty - 4], [x + w, ty + 4]]);
        if (fw >= 10) {
          const dx = x + Math.floor(fw * 0.5) - 2;
          ctx.fillStyle = outline;
          ctx.fillRect(dx - 1, ty - 3, 6, 5);
          ctx.fillStyle = windowWarm;
          ctx.fillRect(dx, ty - 2, 4, 3);
          ctx.fillStyle = '#fff8de';
          ctx.fillRect(dx, ty - 2, 1, 1);
        }
      } else {
        ctx.fillStyle = roof;
        ctx.fillRect(x, ty, w, 4);
        ctx.fillStyle = rimCol;
        ctx.fillRect(x, ty, fw, 1);
        ctx.fillStyle = outline;
        ctx.globalAlpha = 0.32;
        ctx.fillRect(x, ty + 4, fw, 1);
        ctx.globalAlpha = 1;

        if (style === 'rooftopLights') {
          // Rooftop café pergola posts + Edison bulb string lights + tiny plant
          ctx.fillStyle = '#1f1814';
          ctx.fillRect(x + 1, ty - 6, 1, 6);
          ctx.fillRect(x + fw - 2, ty - 6, 1, 6);
          ctx.fillRect(x + 1, ty - 6, fw - 2, 1);
          for (let lx = x + 3; lx < x + fw - 2; lx += 3) {
            ctx.fillStyle = (lx % 6 === 0) ? '#fff8de' : '#ffe08f';
            ctx.fillRect(lx, ty - 4 + (lx & 1), 2, 1);
          }
          ctx.fillStyle = '#5a7837';
          ctx.fillRect(x + 2, ty - 2, 3, 2);
        } else {
          // Rooftop HVAC unit / Korean green-slate water tank silhouette
          ctx.fillStyle = outline;
          ctx.fillRect(x + 2, ty - 4, 6, 4);
          ctx.fillStyle = '#b5ada0';
          ctx.fillRect(x + 3, ty - 3, 4, 3);
          ctx.fillStyle = '#334045';
          ctx.fillRect(x + 4, ty - 2, 2, 1);
        }
      }

      // Cozy framed windows with sills, mullions & warm interior depth
      for (let wy = ty + 7; wy < baseY - 6; wy += 6) {
        const rw = Math.max(4, fw - 4);
        ctx.fillStyle = '#241c18';
        ctx.fillRect(x + 2, wy, rw, 4);
        const isWarm = MathUtils.hash2D(x * 3, wy * 5) > 0.25;
        ctx.fillStyle = isWarm ? windowWarm : windowCool;
        const paneW = Math.max(2, Math.floor((rw - 3) * 0.5));
        ctx.fillRect(x + 3, wy + 1, paneW, 2);
        if (fw >= 14) {
          ctx.fillStyle = isWarm ? '#f0c470' : windowWarm;
          ctx.fillRect(x + fw - 3 - paneW, wy + 1, paneW, 2);
        }
        // Bright glass glint + sunlit sill
        ctx.fillStyle = '#fff8de';
        ctx.fillRect(x + 3, wy + 1, 1, 1);
        ctx.fillStyle = rimCol;
        ctx.fillRect(x + 2, wy + 4, rw, 1);
      }

      // Front door with warm porch light & tiny potted shrub
      ctx.fillStyle = '#241c18';
      ctx.fillRect(x + 2, baseY - 6, 5, 6);
      ctx.fillStyle = doorCol;
      ctx.fillRect(x + 3, baseY - 5, 3, 5);
      ctx.fillStyle = '#ffe08f';
      ctx.fillRect(x + 4, baseY - 7, 1, 1); // porch lamp
      if (fw >= 14) {
        ctx.fillStyle = '#3a5429';
        ctx.fillRect(x + fw - 4, baseY - 3, 3, 3);
        ctx.fillStyle = '#8da352';
        ctx.fillRect(x + fw - 4, baseY - 3, 2, 1);
      }
    },

    drawApartmentBlock(ctx, spec) {
      if (!ctx || !spec) return;
      const MathUtils = PixelCity.MathUtils;
      const x = Math.round(spec.x);
      const y = Math.round(spec.y);
      const w = Math.max(16, Math.round(spec.w));
      const h = Math.max(20, Math.round(spec.h));
      const topY = y - h;
      const sideW = Math.max(6, Math.floor(w * 0.25));
      const frontW = w - sideW;

      const col = spec.col || '#c7bca8';
      const shade = spec.shade || '#8a8275';
      const outline = spec.outline || '#3b3c36';
      const rimCol = spec.rimCol || '#ebe1cf';
      const windowWarm = spec.windowWarm || '#fae09e';
      const windowCool = spec.windowCool || '#9ec2c0';
      const windowDark = spec.windowDark || '#474c48';
      const isFront = !!spec.isFront;
      const rooftopUnit = spec.rooftopUnit !== undefined ? !!spec.rooftopUnit : true;

      ctx.fillStyle = outline;
      ctx.fillRect(x - 1, topY - 1, w + 2, h + 1);
      ctx.fillStyle = col;
      ctx.fillRect(x, topY, frontW, h);
      ctx.fillStyle = shade;
      ctx.fillRect(x + frontW, topY, sideW, h);

      ctx.fillStyle = rimCol;
      ctx.fillRect(x, topY, frontW, 2);
      if (rooftopUnit && frontW >= 18) {
        ctx.fillStyle = '#4f514b';
        ctx.fillRect(x + 5, topY - 5, 11, 5);
        ctx.fillStyle = '#b5aea0';
        ctx.fillRect(x + 6, topY - 4, 7, 4);
        if (w >= 40) {
          ctx.fillStyle = '#6c726d';
          ctx.fillRect(x + frontW - 11, topY - 4, 6, 4);
        }
      }

      const rowStep = isFront ? 6 : 5;
      const colStep = isFront ? 5 : 4;
      const winSize = isFront ? 3 : 2;
      const centerX = x + Math.floor(frontW * 0.5);

      for (let wy = topY + 5; wy < y - 6; wy += rowStep) {
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = '#46443c';
        ctx.fillRect(x + 1, wy + 3, frontW - 2, 1);
        ctx.globalAlpha = 1;

        for (let wx = x + 2; wx < x + frontW - 3; wx += colStep) {
          if (w >= 40 && Math.abs(wx - centerX) < 2) {
            ctx.fillStyle = '#575a54';
            ctx.fillRect(wx, wy, 2, 3);
            continue;
          }
          const hVal = MathUtils.hash2D(wx * 5, wy * 3);
          if (hVal > 0.72) ctx.fillStyle = windowWarm;
          else if (hVal > 0.44) ctx.fillStyle = windowCool;
          else ctx.fillStyle = windowDark;
          ctx.fillRect(wx, wy, winSize, winSize);
        }
      }
    },

    drawBridge(ctx, spec) {
      if (!ctx || !spec) return;
      const DrawUtils = PixelCity.DrawUtils;
      const x1 = Math.round(spec.x1);
      const y1 = Math.round(spec.y1);
      const x2 = Math.round(spec.x2);
      const y2 = Math.round(spec.y2);
      const w = Math.max(4, Math.round(spec.w || 10));
      const piers = Math.max(2, Math.round(spec.piers || 7));
      const style = spec.style || 'girder';
      const deckCol = spec.deckCol || '#b5a894';
      const shadowCol = spec.shadowCol || '#5c5850';
      const highlightCol = spec.highlightCol || '#ebe2d3';
      const trussCol = spec.trussCol || '#69645c';
      const pierLightCol = spec.pierLightCol || '#a89c8a';
      const reflCol = spec.waterReflectionCol || '#2a484c';

      // Support piers with sunlit bevels, stone caps & layered water ripples
      for (let i = 1; i < piers; i++) {
        const t = i / piers;
        const px = Math.round(x1 + (x2 - x1) * t);
        const py = Math.round(y1 + (y2 - y1) * t);
        ctx.fillStyle = '#332f2a';
        ctx.fillRect(px - 3, py + 2, 8, 11);
        ctx.fillStyle = shadowCol;
        ctx.fillRect(px - 2, py + 3, 6, 9);
        ctx.fillStyle = pierLightCol;
        ctx.fillRect(px - 2, py + 3, 2, 9);
        ctx.fillStyle = highlightCol;
        ctx.fillRect(px - 3, py + 2, 8, 1);
        // Shimmering water reflection bands beneath pier
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = reflCol;
        ctx.fillRect(px - 3, py + 13, 8, 2);
        ctx.fillRect(px - 2, py + 16, 6, 2);
        ctx.fillRect(px - 1, py + 19, 4, 1);
        ctx.globalAlpha = 1;
      }

      // Underside arch ribs for 'arch' bridges
      if (style === 'arch') {
        ctx.strokeStyle = shadowCol;
        ctx.lineWidth = 2;
        for (let i = 0; i < piers; i++) {
          const t0 = i / piers;
          const t1 = (i + 1) / piers;
          const tm = (t0 + t1) * 0.5;
          const ax = Math.round(x1 + (x2 - x1) * t0);
          const ay = Math.round(y1 + (y2 - y1) * t0) + 9;
          const bx = Math.round(x1 + (x2 - x1) * t1);
          const by = Math.round(y1 + (y2 - y1) * t1) + 9;
          const mx = Math.round(x1 + (x2 - x1) * tm);
          const my = Math.round(y1 + (y2 - y1) * tm) + 1;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(mx, my);
          ctx.lineTo(bx, by);
          ctx.stroke();
        }
      }

      // Main bridge deck: dark underside shadow, deck surface, sunlit curb highlight & lane dashes
      DrawUtils.drawLineThick(ctx, x1 + 3, y1 + 1, x2 + 3, y2 + 1, w, shadowCol);
      DrawUtils.drawLineThick(ctx, x1, y1, x2, y2, Math.max(2, w - 2), deckCol);
      DrawUtils.drawLineThick(ctx, x1 - 2, y1, x2 - 2, y2, 1, highlightCol);
      if (w >= 8) {
        DrawUtils.drawDashedPath(ctx, [[x1, y1], [x2, y2]], '#e3c98a', 1, 4, 4);
      }

      // Bridge deck streetlamps along the railing
      const lampCount = Math.max(4, piers);
      for (let i = 1; i < lampCount; i++) {
        const t = i / lampCount;
        const lx = Math.round(x1 + (x2 - x1) * t);
        const ly = Math.round(y1 + (y2 - y1) * t);
        ctx.fillStyle = '#332f2a';
        ctx.fillRect(lx - 4, ly - 5, 1, 5);
        ctx.fillStyle = '#ffe08f';
        ctx.fillRect(lx - 4, ly - 6, 2, 1);
      }

      // Steel truss overhead portal frames with diagonal bracing
      if (style === 'truss') {
        ctx.strokeStyle = trussCol;
        ctx.lineWidth = 1;
        const frames = Math.max(3, piers - 1);
        let prevX = null;
        let prevY = null;
        for (let i = 1; i < frames; i++) {
          const t = i / frames;
          const ax = Math.round(x1 + (x2 - x1) * t);
          const ay = Math.round(y1 + (y2 - y1) * t);
          ctx.beginPath();
          ctx.moveTo(ax - 5, ay);
          ctx.lineTo(ax - 5, ay - 9);
          ctx.lineTo(ax + 5, ay - 9);
          ctx.lineTo(ax + 5, ay);
          ctx.stroke();
          if (prevX !== null) {
            ctx.beginPath();
            ctx.moveTo(prevX - 5, prevY - 9);
            ctx.lineTo(ax - 5, ay - 9);
            ctx.moveTo(prevX + 5, prevY - 9);
            ctx.lineTo(ax + 5, ay - 9);
            ctx.moveTo(prevX - 5, prevY - 9);
            ctx.lineTo(ax - 5, ay);
            ctx.stroke();
          }
          prevX = ax;
          prevY = ay;
        }
      } else if (style === 'suspension') {
        const towerH = Math.max(18, Math.round(spec.towerHeight || 26));
        const tA = 0.28;
        const tB = 0.72;
        const tAx = Math.round(x1 + (x2 - x1) * tA);
        const tAy = Math.round(y1 + (y2 - y1) * tA);
        const tBx = Math.round(x1 + (x2 - x1) * tB);
        const tBy = Math.round(y1 + (y2 - y1) * tB);

        ctx.strokeStyle = trussCol;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x1, y1 - 2);
        ctx.lineTo(tAx, tAy - towerH);
        const midSteps = 8;
        for (let s = 1; s <= midSteps; s++) {
          const u = s / midSteps;
          const sag = Math.sin(u * Math.PI) * Math.round(towerH * 0.58);
          const cx = Math.round(tAx + (tBx - tAx) * u);
          const cy = Math.round(tAy - towerH + (tBy - tAy) * u + sag);
          ctx.lineTo(cx, cy);
        }
        ctx.lineTo(x2, y2 - 2);
        ctx.stroke();

        ctx.fillStyle = trussCol;
        for (let s = 1; s < midSteps; s++) {
          const u = s / midSteps;
          const sag = Math.sin(u * Math.PI) * Math.round(towerH * 0.58);
          const cx = Math.round(tAx + (tBx - tAx) * u);
          const deckY = Math.round(tAy + (tBy - tAy) * u);
          const cableY = Math.round(deckY - towerH + sag);
          if (deckY > cableY) ctx.fillRect(cx, cableY, 1, deckY - cableY);
        }

        ctx.fillStyle = shadowCol;
        ctx.fillRect(tAx - 3, tAy - towerH, 6, towerH + 2);
        ctx.fillRect(tBx - 3, tBy - towerH, 6, towerH + 2);
        ctx.fillStyle = highlightCol;
        ctx.fillRect(tAx - 2, tAy - towerH, 2, towerH);
        ctx.fillRect(tBx - 2, tBy - towerH, 2, towerH);
        ctx.fillRect(tAx - 4, tAy - towerH + 4, 8, 2);
        ctx.fillRect(tBx - 4, tBy - towerH + 4, 8, 2);
      }
    },

    drawStreetStall(ctx, x, y, opts) {
      if (!ctx) return;
      const o = opts || {};
      const sx = Math.round(x);
      const sy = Math.round(y);
      const w = Math.max(16, Math.round(o.w || 22));
      const h = Math.max(14, Math.round(o.h || 18));
      const outline = o.outline || '#16110e';
      const awningCol = o.awningCol || '#d96452';
      const stripeCol = o.stripeCol || '#fff0cc';
      const counterGlow = o.counterGlow || '#fae09e';
      const counterBase = o.counterBase || '#6e4e38';

      // Ground cast shadow
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = '#140e0a';
      ctx.fillRect(sx + 1, sy + h - 1, w + 1, 3);
      ctx.globalAlpha = 1;

      // Stall outer frame
      ctx.fillStyle = outline;
      ctx.fillRect(sx, sy, w, h);

      // 3D Striped pitched canvas awning with top sunlit rim & scalloped overhang
      const awningH = Math.max(5, Math.floor(h * 0.36));
      ctx.fillStyle = awningCol;
      ctx.fillRect(sx + 1, sy + 1, w - 2, awningH);
      ctx.fillStyle = stripeCol;
      for (let ax = sx + 4; ax < sx + w - 3; ax += 6) {
        ctx.fillRect(ax, sy + 1, Math.min(3, sx + w - 1 - ax), awningH);
      }
      // Sunlit roof ridge highlight & drop shadow beneath awning
      ctx.fillStyle = '#fff8de';
      ctx.globalAlpha = 0.45;
      ctx.fillRect(sx + 1, sy + 1, w - 2, 1);
      ctx.globalAlpha = 1;
      ctx.fillStyle = outline;
      ctx.fillRect(sx + 1, sy + awningH + 1, w - 2, 1);

      // Warm glowing interior display + hanging incandescent bulbs + sizzling food pans
      const openY = sy + awningH + 2;
      const openH = Math.max(4, h - awningH - 5);
      ctx.fillStyle = '#6e4d33';
      ctx.fillRect(sx + 2, openY, w - 4, 2);
      ctx.fillStyle = counterGlow;
      ctx.fillRect(sx + 2, openY + 1, w - 4, openH - 1);
      // Hanging warm bulbs under awning
      ctx.fillStyle = '#fff8de';
      ctx.fillRect(sx + 4, openY, 2, 1);
      ctx.fillRect(sx + w - 6, openY, 2, 1);
      // Tiny vendor silhouette + colorful food trays (tteokbokki/odeng)
      ctx.fillStyle = '#241c18';
      ctx.fillRect(sx + Math.floor(w * 0.5) - 1, openY + 1, 3, 3);
      ctx.fillStyle = '#c94f3d';
      ctx.fillRect(sx + 3, sy + h - 5, 4, 2);
      ctx.fillStyle = '#e3b664';
      ctx.fillRect(sx + w - 7, sy + h - 5, 4, 2);

      // Wooden serving ledge & lower counter apron
      ctx.fillStyle = '#b58454';
      ctx.fillRect(sx + 1, sy + h - 4, w - 2, 1);
      ctx.fillStyle = counterBase;
      ctx.fillRect(sx + 2, sy + h - 3, w - 4, 2);

      // Tiny wooden customer stools in front of stall
      ctx.fillStyle = outline;
      ctx.fillRect(sx + 4, sy + h, 3, 2);
      ctx.fillRect(sx + w - 7, sy + h, 3, 2);
      ctx.fillStyle = '#c9945c';
      ctx.fillRect(sx + 4, sy + h, 3, 1);
      ctx.fillRect(sx + w - 7, sy + h, 3, 1);
    },

    drawBench(ctx, x, y, outline) {
      if (!ctx) return;
      const ix = Math.round(x);
      const iy = Math.round(y);
      const isObj = outline && typeof outline === 'object';
      const outCol = isObj ? (outline.outline || '#16110e') : (outline || '#16110e');
      const woodHi = isObj ? (outline.woodHi || '#c48352') : '#c48352';
      const woodLight = isObj ? (outline.woodLight || '#a86b43') : '#a86b43';
      const woodDark = isObj ? (outline.woodDark || '#7a4a2c') : '#7a4a2c';
      const legCol = isObj ? (outline.legCol || '#2b3236') : '#2b3236';

      // Soft cast ground shadow
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = '#140e0a';
      ctx.fillRect(ix + 2, iy + 9, 24, 4);
      ctx.globalAlpha = 1;

      // Isometric slatted bench frame, backrest slats, seat slats, wrought-iron armrests & legs
      ctx.fillStyle = outCol;
      ctx.fillRect(ix, iy, 24, 12);
      // Backrest slats
      ctx.fillStyle = woodHi;
      ctx.fillRect(ix + 2, iy + 1, 20, 1);
      ctx.fillStyle = woodLight;
      ctx.fillRect(ix + 2, iy + 2, 20, 2);
      ctx.fillStyle = outCol;
      ctx.fillRect(ix + 2, iy + 4, 20, 1);
      // Seat slats
      ctx.fillStyle = woodHi;
      ctx.fillRect(ix + 2, iy + 5, 20, 1);
      ctx.fillStyle = woodDark;
      ctx.fillRect(ix + 2, iy + 6, 20, 2);
      // Wrought-iron side armrests & legs
      ctx.fillStyle = legCol;
      ctx.fillRect(ix + 1, iy + 2, 2, 9);
      ctx.fillRect(ix + 21, iy + 2, 2, 9);
      ctx.fillStyle = '#6c7578';
      ctx.fillRect(ix + 1, iy + 2, 1, 4);
      ctx.fillRect(ix + 21, iy + 2, 1, 4);
    },

    drawStreetlampPost(ctx, x, y, opts) {
      if (!ctx) return;
      const o = opts || {};
      const ix = Math.round(x);
      const iy = Math.round(y);
      const style = o.style || 'vintage';
      const outline = o.outline || '#16110e';
      const lampGlow = o.lampGlow || '#ffe08f';
      const postCol = o.postCol || '#455054';

      if (style === 'stoneLantern') {
        const stoneDark = o.stoneDark || '#7d7265';
        const stoneLight = o.stoneLight || '#cfc2ae';
        // Cast shadow
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = '#140e0a';
        ctx.fillRect(ix - 3, iy + 3, 10, 3);
        ctx.globalAlpha = 1;
        // Traditional granite stone lantern with pagoda cap & warm paper core
        ctx.fillStyle = outline;
        ctx.fillRect(ix - 4, iy - 12, 9, 16);
        ctx.fillRect(ix - 5, iy - 10, 11, 4);
        ctx.fillStyle = stoneLight;
        ctx.fillRect(ix - 4, iy - 10, 9, 2);
        ctx.fillRect(ix - 2, iy - 11, 5, 1);
        ctx.fillStyle = stoneDark;
        ctx.fillRect(ix - 2, iy - 4, 5, 7);
        ctx.fillStyle = stoneLight;
        ctx.fillRect(ix - 3, iy + 1, 7, 2); // stone plinth base
        ctx.fillStyle = '#241c18';
        ctx.fillRect(ix - 2, iy - 7, 5, 3);
        ctx.fillStyle = lampGlow;
        ctx.fillRect(ix - 1, iy - 7, 3, 2);
        ctx.fillStyle = '#fff8de';
        ctx.fillRect(ix, iy - 7, 1, 2);
      } else if (style === 'modern') {
        const armDir = o.armDir === -1 ? -1 : 1;
        ctx.fillStyle = outline;
        ctx.fillRect(ix - 1, iy - 2, 4, 28);
        ctx.fillRect(ix - 2, iy + 24, 6, 2);
        const armX = armDir > 0 ? ix : ix - 8;
        ctx.fillRect(armX, iy - 3, 9, 4);
        ctx.fillStyle = postCol;
        ctx.fillRect(ix, iy, 2, 24);
        ctx.fillRect(armX + 1, iy - 2, 7, 2);
        ctx.fillStyle = lampGlow;
        ctx.fillRect(armDir > 0 ? ix + 3 : ix - 7, iy, 5, 2);
      } else {
        // Cast ground shadow
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = '#140e0a';
        ctx.fillRect(ix - 2, iy + 25, 9, 3);
        ctx.globalAlpha = 1;
        // Classic ornate vintage iron lantern streetlamp post
        ctx.fillStyle = outline;
        ctx.fillRect(ix - 1, iy, 4, 26);
        ctx.fillRect(ix - 3, iy + 22, 8, 4);
        ctx.fillRect(ix - 4, iy - 5, 10, 7);
        ctx.fillRect(ix - 2, iy - 7, 6, 2); // finial cap
        ctx.fillStyle = postCol;
        ctx.fillRect(ix, iy + 2, 2, 21);
        ctx.fillRect(ix - 2, iy + 23, 6, 2);
        ctx.fillStyle = '#75858a';
        ctx.fillRect(ix, iy + 2, 1, 20); // sunlit pole edge
        ctx.fillRect(ix - 3, iy - 4, 8, 1); // lantern roof rim
        ctx.fillStyle = lampGlow;
        ctx.fillRect(ix - 3, iy - 3, 8, 4);
        ctx.fillStyle = '#fff8de';
        ctx.fillRect(ix - 1, iy - 2, 4, 2);
        // Subtle 1px golden halo specks
        ctx.fillStyle = lampGlow;
        ctx.globalAlpha = 0.65;
        ctx.fillRect(ix - 5, iy - 2, 1, 2);
        ctx.fillRect(ix + 6, iy - 2, 1, 2);
        ctx.globalAlpha = 1;
      }
    }
  };

  PixelCity.ArchKit = ArchKit;
})(window);
