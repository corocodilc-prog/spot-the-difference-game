/* ==========================================================================
   PixelCity Engine — effects-kit.js (City-Agnostic, Strict Zero-GC)
   Declarative Real-Time 16-Bit Effects Runner:
   Traffic, Path Vehicles, Crowd Streams, Watercraft, Flicker Lights, Beacons,
   Media Facades, Fireworks, Word Fireworks, Aircraft, Drifting Sprites & Weather
   ========================================================================== */
(function (global) {
  'use strict';

  const PixelCity = global.PixelCity = global.PixelCity || {};

  // Module-scope reusable scratch vector (Strict Zero-GC in render loops)
  const _pt = { x: 0, y: 0 };

  // Module-scope constant palettes (Zero per-frame array allocations)
  const DEFAULT_COAT_COLORS = ['#d96b57', '#6cb0ad', '#e8c264', '#f2e0c2', '#7a9456', '#c97892', '#5b7685', '#b8824c'];
  const DEFAULT_CAR_COLORS = ['#c9644f', '#d6cbb8', '#5b7a8c', '#e0b85c'];
  const DEFAULT_PETAL_COLORS = ['#ffd6e5', '#ffb3cc', '#ffeef5', '#f59ab8'];
  const DEFAULT_FIREFLY_COLORS = ['#ffe88a', '#fff5b8', '#c7f284'];

  // Precomputed unit-circle trig tables for Zero-GC fireworks & halo rings
  const COS16 = new Float32Array(16);
  const SIN16 = new Float32Array(16);
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    COS16[i] = Math.cos(a);
    SIN16[i] = Math.sin(a);
  }

  const COS12 = new Float32Array(12);
  const SIN12 = new Float32Array(12);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6 + 0.19;
    COS12[i] = Math.cos(a);
    SIN12[i] = Math.sin(a);
  }

  const COS8 = new Float32Array(8);
  const SIN8 = new Float32Array(8);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + 0.35;
    COS8[i] = Math.cos(a);
    SIN8[i] = Math.sin(a);
  }

  const COS10 = new Float32Array(10);
  const SIN10 = new Float32Array(10);
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 + 0.42;
    COS10[i] = Math.cos(a);
    SIN10[i] = Math.sin(a);
  }

  const COS20 = new Float32Array(20);
  const SIN20 = new Float32Array(20);
  for (let i = 0; i < 20; i++) {
    const a = (i * Math.PI) / 10;
    COS20[i] = Math.cos(a);
    SIN20[i] = Math.sin(a);
  }

  // Module-scope helper to draw a pixel pedestrian without creating closures
  function drawWalkerPixel(ctx, px, py, bob, scaleMode, outCol, headCol, coatCol) {
    if (scaleMode === 'mini') {
      ctx.fillStyle = outCol;
      ctx.fillRect(px, py - 4 - bob, 3, 5);
      ctx.fillStyle = coatCol;
      ctx.fillRect(px + 1, py - 3 - bob, 1, 3);
    } else if (scaleMode === 'small') {
      ctx.fillStyle = outCol;
      ctx.fillRect(px - 1, py - 5 - bob, 4, 6);
      ctx.fillStyle = headCol;
      ctx.fillRect(px, py - 4 - bob, 2, 2);
      ctx.fillStyle = coatCol;
      ctx.fillRect(px, py - 2 - bob, 2, 3);
    } else {
      ctx.fillStyle = outCol;
      ctx.fillRect(px - 1, py - 6 - bob, 5, 8);
      ctx.fillStyle = headCol;
      ctx.fillRect(px, py - 5 - bob, 3, 2);
      ctx.fillStyle = coatCol;
      ctx.fillRect(px, py - 3 - bob, 3, 4);
    }
  }

  // Compact 3x5 micro-glyphs for transit side badges ('B', 'G', 'R', 'Y') — Zero-GC
  const BUS_BADGE_GLYPHS = {
    B: [0x6, 0x5, 0x6, 0x5, 0x6], // 110, 101, 110, 101, 110
    G: [0x7, 0x4, 0x5, 0x5, 0x7], // 111, 100, 101, 101, 111
    R: [0x6, 0x5, 0x6, 0x5, 0x5],
    Y: [0x5, 0x5, 0x2, 0x2, 0x2]
  };

  function drawBusBadgeLetter(ctx, letter, x, y, col) {
    const rows = BUS_BADGE_GLYPHS[letter];
    if (!rows) return;
    ctx.fillStyle = col;
    for (let r = 0; r < 5; r++) {
      const bits = rows[r];
      if (bits & 4) ctx.fillRect(x, y + r, 1, 1);
      if (bits & 2) ctx.fillRect(x + 1, y + r, 1, 1);
      if (bits & 1) ctx.fillRect(x + 2, y + r, 1, 1);
    }
  }

  // Module-scope vehicle drawers (Strict Zero-GC, High-Detail Transit Bus Livery)
  function drawBusVehicle(ctx, cx, cy, route, isStopped, elapsed, outCol) {
    const compact = !!route.compact;
    const facingLeft = !!route.reverse;
    const primary = route.color || '#388e3c';
    const roofHi = route.roofHighlight || '#60ba5b';
    const lowerShade = route.lowerShade || '#215c27';
    const roofPodCol = route.roofPodColor || primary;
    const roofPodHi = route.roofPodHighlight || roofHi;
    const winCol = route.windowColor || '#f7e1a1';
    const windshieldCol = route.windshieldColor || '#8ec2c4';
    const headCol = route.headlightColor || '#fff8de';
    const badgeLetter = route.badgeLetter || null;
    const badgeBg = route.badgeBg || '#f5f0e4';
    const plateCol = route.plateColor || '#e6b842';

    if (compact) {
      // High-Detail Compact City Bus (32x18px — configurable single-tone transit livery)
      const bx = cx - 16;
      const by = cy - 14;

      // Ground shadow
      ctx.globalAlpha = 0.38;
      ctx.fillStyle = '#120e0a';
      ctx.fillRect(bx + 2, by + 16, 28, 4);
      ctx.globalAlpha = 1;

      // Iconic CNG Roof Pod (white for Blue Bus, green for Green Bus)
      const podX = facingLeft ? bx + 5 : bx + 7;
      ctx.fillStyle = outCol;
      ctx.fillRect(podX, by - 4, 20, 5);
      ctx.fillStyle = roofPodCol;
      ctx.fillRect(podX + 1, by - 3, 18, 3);
      ctx.fillStyle = roofPodHi;
      ctx.fillRect(podX + 2, by - 3, 16, 1);

      // Main body shell & shaded lower skirt
      ctx.fillStyle = outCol;
      ctx.fillRect(bx, by, 32, 18);
      ctx.fillStyle = primary;
      ctx.fillRect(bx + 1, by + 1, 30, 15);
      ctx.fillStyle = roofHi;
      ctx.fillRect(bx + 1, by + 1, 30, 2);
      ctx.fillStyle = lowerShade;
      ctx.fillRect(bx + 1, by + 14, 30, 2);

      // Continuous dark-tinted glass window band
      ctx.fillStyle = '#1b2b33';
      ctx.fillRect(bx + 2, by + 3, 28, 7);

      if (!facingLeft) {
        // Facing Right: Rear passenger windows + Front panoramic windshield + LED destination
        ctx.fillStyle = winCol;
        ctx.fillRect(bx + 3, by + 4, 5, 5);
        ctx.fillRect(bx + 10, by + 4, 5, 5);
        ctx.fillRect(bx + 17, by + 4, 5, 5);
        // Tiny passenger head silhouettes
        ctx.fillStyle = '#40342d';
        ctx.fillRect(bx + 5, by + 6, 2, 3);
        ctx.fillRect(bx + 12, by + 6, 2, 3);
        // Panoramic windshield + amber LED route number bar + glass reflection
        ctx.fillStyle = windshieldCol;
        ctx.fillRect(bx + 24, by + 4, 6, 6);
        ctx.fillStyle = '#ffe08f';
        ctx.fillRect(bx + 25, by + 4, 4, 1); // LED route number
        ctx.fillStyle = '#fff8de';
        ctx.fillRect(bx + 25, by + 6, 2, 1);
        // White vertical side badge ('B'/'G') + folding middle door
        ctx.fillStyle = badgeBg;
        ctx.fillRect(bx + 10, by + 10, 5, 6);
        if (badgeLetter) drawBusBadgeLetter(ctx, badgeLetter, bx + 11, by + 10, primary);
        ctx.fillStyle = '#243a42';
        ctx.fillRect(bx + 17, by + 10, 5, 6);
        ctx.fillStyle = '#6e9da1';
        ctx.fillRect(bx + 18, by + 11, 3, 4);
        // Headlight, yellow commercial plate & rear taillight
        ctx.fillStyle = headCol;
        ctx.fillRect(bx + 30, by + 12, 3, 2);
        ctx.fillStyle = plateCol;
        ctx.fillRect(bx + 27, by + 14, 3, 2);
        ctx.fillStyle = '#c94636';
        ctx.fillRect(bx - 1, by + 12, 2, 2);
      } else {
        // Facing Left: Front panoramic windshield on left + passenger windows right
        ctx.fillStyle = windshieldCol;
        ctx.fillRect(bx + 2, by + 4, 6, 6);
        ctx.fillStyle = '#ffe08f';
        ctx.fillRect(bx + 3, by + 4, 4, 1);
        ctx.fillStyle = '#fff8de';
        ctx.fillRect(bx + 3, by + 6, 2, 1);
        ctx.fillStyle = winCol;
        ctx.fillRect(bx + 10, by + 4, 5, 5);
        ctx.fillRect(bx + 17, by + 4, 5, 5);
        ctx.fillRect(bx + 24, by + 4, 5, 5);
        ctx.fillStyle = '#40342d';
        ctx.fillRect(bx + 12, by + 6, 2, 3);
        ctx.fillRect(bx + 25, by + 6, 2, 3);
        // White vertical side badge ('B'/'G') + folding middle door
        ctx.fillStyle = badgeBg;
        ctx.fillRect(bx + 17, by + 10, 5, 6);
        if (badgeLetter) drawBusBadgeLetter(ctx, badgeLetter, bx + 18, by + 10, primary);
        ctx.fillStyle = '#243a42';
        ctx.fillRect(bx + 10, by + 10, 5, 6);
        ctx.fillStyle = '#6e9da1';
        ctx.fillRect(bx + 11, by + 11, 3, 4);
        // Headlight on left, yellow plate & taillight on right
        ctx.fillStyle = headCol;
        ctx.fillRect(bx - 1, by + 12, 3, 2);
        ctx.fillStyle = plateCol;
        ctx.fillRect(bx + 2, by + 14, 3, 2);
        ctx.fillStyle = '#c94636';
        ctx.fillRect(bx + 31, by + 12, 2, 2);
      }

      // Tires & silver alloy hubcaps
      ctx.fillStyle = '#14110f';
      ctx.fillRect(bx + 5, by + 15, 6, 4);
      ctx.fillRect(bx + 21, by + 15, 6, 4);
      ctx.fillStyle = '#b5ada0';
      ctx.fillRect(bx + 7, by + 16, 2, 2);
      ctx.fillRect(bx + 23, by + 16, 2, 2);
      return;
    }

    // High-Detail Full-Size City Transit Bus (44x23px — configurable transit livery)
    const bx = cx - 22;
    const by = cy - 19;

    // Ground shadow
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = '#120e0a';
    ctx.fillRect(bx + 2, by + 21, 42, 5);
    ctx.globalAlpha = 1;

    // Signature Sculpted Rooftop CNG / Electric Battery Pod with louver vents
    ctx.fillStyle = outCol;
    ctx.fillRect(bx + 7, by - 5, 27, 6);
    ctx.fillStyle = roofPodCol;
    ctx.fillRect(bx + 8, by - 4, 25, 4);
    ctx.fillStyle = roofPodHi;
    ctx.fillRect(bx + 9, by - 4, 23, 1);
    ctx.fillStyle = lowerShade;
    ctx.fillRect(bx + 11, by - 2, 4, 1);
    ctx.fillRect(bx + 18, by - 2, 4, 1);
    ctx.fillRect(bx + 25, by - 2, 4, 1);

    // Main bus body outline & vibrant single-color transit livery + trim band
    ctx.fillStyle = outCol;
    ctx.fillRect(bx, by, 44, 23);
    ctx.fillStyle = primary;
    ctx.fillRect(bx + 2, by + 2, 40, 19);
    ctx.fillStyle = roofHi;
    ctx.fillRect(bx + 2, by + 2, 40, 2);
    // Subtle dark rubber bumper rub-rail & lower shaded skirt
    ctx.fillStyle = lowerShade;
    ctx.fillRect(bx + 2, by + 18, 40, 3);
    ctx.fillStyle = '#1b2024';
    ctx.fillRect(bx + 2, by + 20, 40, 1);

    // Continuous tinted panoramic glass window band
    ctx.fillStyle = '#192930';
    ctx.fillRect(bx + 3, by + 4, 38, 9);

    // Three sunlit passenger windows with mullions, glass sheen & tiny seated riders
    const winXs = [bx + 4, bx + 13, bx + 22];
    for (let w = 0; w < 3; w++) {
      const wx = winXs[w];
      ctx.fillStyle = '#4e777d';
      ctx.fillRect(wx, by + 5, 7, 2);
      ctx.fillStyle = winCol;
      ctx.fillRect(wx, by + 7, 7, 5);
      ctx.fillStyle = '#fff8de';
      ctx.fillRect(wx + 1, by + 5, 2, 1); // diagonal glass glint
      // Tiny passenger silhouette inside bus
      ctx.fillStyle = '#3b2e26';
      ctx.fillRect(wx + 2 + (w & 1), by + 8, 2, 4);
    }

    // Tall Panoramic Front Windshield + Amber LED Route Matrix ("01A" / "262") + Wipers
    ctx.fillStyle = windshieldCol;
    ctx.fillRect(bx + 31, by + 5, 9, 8);
    ctx.fillStyle = '#182226';
    ctx.fillRect(bx + 32, by + 5, 7, 2); // LED destination header box
    ctx.fillStyle = '#ffe08f';
    ctx.fillRect(bx + 33, by + 5, 2, 1);
    ctx.fillRect(bx + 36, by + 5, 2, 1);
    ctx.fillStyle = '#fff8de';
    ctx.fillRect(bx + 32, by + 8, 3, 1);
    ctx.fillRect(bx + 33, by + 9, 2, 1); // specular windshield streak
    ctx.fillStyle = '#16110e';
    ctx.fillRect(bx + 34, by + 11, 1, 2); // wiper blade
    ctx.fillRect(bx + 37, by + 11, 1, 2);

    // Signature Tall White Side Badge Panel with crisp 'G' or 'B' emblem (matching reference!)
    if (badgeLetter) {
      ctx.fillStyle = badgeBg;
      ctx.fillRect(bx + 12, by + 13, 6, 7);
      drawBusBadgeLetter(ctx, badgeLetter, bx + 13, by + 14, primary);
    }

    // Folding Middle Boarding Door & Front Door (glows warm amber when stopped at bus shelter)
    ctx.fillStyle = '#1f333b';
    ctx.fillRect(bx + 21, by + 12, 7, 9);
    ctx.fillStyle = isStopped ? '#ffe5a3' : '#5f8a8e';
    ctx.fillRect(bx + 22, by + 13, 2, 7);
    ctx.fillRect(bx + 25, by + 13, 2, 7);
    // Front door glass strip near windshield
    ctx.fillStyle = '#243a42';
    ctx.fillRect(bx + 29, by + 12, 3, 9);
    ctx.fillStyle = isStopped ? '#fae09e' : '#73a3a6';
    ctx.fillRect(bx + 30, by + 13, 1, 6);

    // Front Side-View Mirror Bracket
    ctx.fillStyle = outCol;
    ctx.fillRect(bx + 42, by + 5, 2, 4);

    // Wheels, Wheel-Well Arches & Bright Silver Alloy Hubcaps
    ctx.fillStyle = '#14110f';
    ctx.fillRect(bx + 5, by + 19, 8, 5);
    ctx.fillRect(bx + 30, by + 19, 8, 5);
    ctx.fillStyle = '#b8b0a2';
    ctx.fillRect(bx + 7, by + 20, 4, 3);
    ctx.fillRect(bx + 32, by + 20, 4, 3);
    ctx.fillStyle = '#5c5852';
    ctx.fillRect(bx + 8, by + 21, 2, 1);
    ctx.fillRect(bx + 33, by + 21, 2, 1);

    // Twin Bright Headlights, Yellow Commercial License Plate & Rear Brake Lights
    ctx.fillStyle = headCol;
    ctx.fillRect(bx + 41, by + 15, 4, 3);
    ctx.fillStyle = plateCol;
    ctx.fillRect(bx + 37, by + 17, 4, 2);
    ctx.fillStyle = isStopped ? '#ff6247' : '#b84232';
    ctx.fillRect(bx - 1, by + 15, 3, 3);
    // Blinking amber boarding beacon on roof when stopped at a bus stop
    if (isStopped && (Math.floor(elapsed * 5) & 1)) {
      ctx.fillStyle = '#ffcf5c';
      ctx.fillRect(bx + 19, by - 6, 5, 2);
    }
  }

  function drawShuttleVehicle(ctx, cx, cy, route, outCol) {
    const primary = route.color || '#e6c04c';
    const secondary = route.colorSecondary || '#4e7a48';
    const winCol = route.windowColor || '#8ec2c4';
    const headCol = route.headlightColor || '#fff3b8';

    ctx.fillStyle = outCol;
    ctx.fillRect(cx - 6, cy - 5, 12, 7);
    ctx.fillStyle = primary;
    ctx.fillRect(cx - 5, cy - 4, 10, 5);
    ctx.fillStyle = secondary;
    ctx.fillRect(cx - 5, cy - 1, 10, 2);
    ctx.fillStyle = winCol;
    ctx.fillRect(cx - 4, cy - 3, 8, 2);
    ctx.fillStyle = headCol;
    ctx.fillRect(route.reverse ? cx - 9 : cx + 6, cy - 2, 3, 2);
  }

  function drawCarVehicle(ctx, cx, cy, route, idx, outCol) {
    const colors = route.colors || DEFAULT_CAR_COLORS;
    const bodyCol = route.color || colors[idx % colors.length];
    const headCol = route.headlightColor || '#ffe599';

    ctx.fillStyle = outCol;
    if (route.style === 'taxi') {
      const front = route.reverse ? -1 : 1;
      ctx.fillRect(cx - 13, cy - 6, 27, 9);
      ctx.fillRect(cx - 8, cy - 11, 16, 7);
      ctx.fillStyle = bodyCol;
      ctx.fillRect(cx - 12, cy - 5, 25, 6);
      ctx.fillRect(cx - 7, cy - 10, 14, 5);
      ctx.fillStyle = '#fff2bd';
      ctx.fillRect(cx - 3, cy - 13, 6, 2);
      ctx.fillRect(cx - 12, cy - 4, 25, 2);
      ctx.fillStyle = '#47455e';
      ctx.fillRect(cx - 6, cy - 9, 5, 4);
      ctx.fillRect(cx + 1, cy - 9, 5, 4);
      ctx.fillStyle = headCol;
      ctx.fillRect(cx + front * 12, cy - 4, 2, 2);
      ctx.fillStyle = '#e04c3a';
      ctx.fillRect(cx - front * 12, cy - 4, 2, 2);
      for (let x = cx - 10; x < cx + 9; x += 16) {
        ctx.fillStyle = outCol;
        ctx.fillRect(x, cy - 1, 5, 5);
        ctx.fillStyle = '#b49c88';
        ctx.fillRect(x + 1, cy, 3, 2);
      }
      return;
    }
    ctx.fillRect(cx - 4, cy - 3, 8, 5);
    ctx.fillStyle = bodyCol;
    ctx.fillRect(cx - 3, cy - 2, 6, 3);
    ctx.fillStyle = headCol;
    ctx.fillRect(route.reverse ? cx - 6 : cx + 4, cy - 1, 2, 1);
  }

  function drawTramVehicle(ctx, cx, cy, route, isStopped, elapsed, outCol) {
    const tx = cx - 18;
    const ty = cy - 15;
    const primary = route.color || '#c95442';
    const secondary = route.colorSecondary || '#f0e2c4';
    const winCol = route.windowColor || '#fae09e';

    // Ground shadow
    ctx.globalAlpha = 0.38;
    ctx.fillStyle = '#120e0a';
    ctx.fillRect(tx + 1, ty + 16, 34, 4);
    ctx.globalAlpha = 1;

    // Rooftop pantograph collector
    ctx.fillStyle = '#5c6669';
    ctx.fillRect(tx + 13, ty - 5, 10, 1);
    ctx.fillRect(tx + 15, ty - 4, 1, 4);
    ctx.fillRect(tx + 20, ty - 4, 1, 4);

    // Tram body
    ctx.fillStyle = outCol;
    ctx.fillRect(tx, ty, 36, 17);
    ctx.fillStyle = secondary;
    ctx.fillRect(tx + 1, ty + 1, 34, 8);
    ctx.fillStyle = primary;
    ctx.fillRect(tx + 1, ty + 9, 34, 6);
    ctx.fillStyle = '#2d3b42';
    ctx.fillRect(tx + 3, ty + 3, 30, 5);

    // Warm glowing tram windows
    ctx.fillStyle = winCol;
    for (let wx = tx + 4; wx <= tx + 28; wx += 6) {
      ctx.fillRect(wx, ty + 4, 4, 3);
    }

    // Steel bogies & headlights
    ctx.fillStyle = '#262422';
    ctx.fillRect(tx + 5, ty + 15, 7, 3);
    ctx.fillRect(tx + 24, ty + 15, 7, 3);
    ctx.fillStyle = '#fff3b8';
    ctx.fillRect(route.reverse ? tx - 2 : tx + 35, ty + 11, 3, 2);
    if (isStopped && (Math.floor(elapsed * 5) & 1)) {
      ctx.fillStyle = '#ffcf5c';
      ctx.fillRect(tx + 16, ty + 1, 4, 1);
    }
  }

  const EffectsKit = {
    prepare(effectsCfg) {
      const cfg = effectsCfg || {};
      const PathUtils = PixelCity.PathUtils;

      // Pre-compile path vehicle routes once on world boot
      const rawVehicles = cfg.pathVehicles || [];
      const pathVehicles = [];
      for (let i = 0; i < rawVehicles.length; i++) {
        const v = rawVehicles[i];
        if (!v) continue;
        const compiled = v.compiledPath || (v.points && PathUtils ? PathUtils.compile(v.points) : null);
        if (!compiled) continue;
        pathVehicles.push({
          compiledPath: compiled,
          style: v.style || 'car',
          count: Math.max(1, v.count || 1),
          speed: typeof v.speed === 'number' ? v.speed : 0.08,
          duration: typeof v.duration === 'number' ? v.duration : 0,
          phaseOffset: typeof v.phaseOffset === 'number' ? v.phaseOffset : 0,
          spacing: typeof v.spacing === 'number' ? v.spacing : (1 / Math.max(1, v.count || 1)),
          reverse: !!v.reverse,
          useSegmentSampling: !!v.useSegmentSampling,
          stopWindow: v.stopWindow || null,
          stopAt: typeof v.stopAt === 'number' ? v.stopAt : 0.5,
          color: v.color || null,
          colorSecondary: v.colorSecondary || null,
          roofHighlight: v.roofHighlight || null,
          lowerShade: v.lowerShade || null,
          roofPodColor: v.roofPodColor || null,
          roofPodHighlight: v.roofPodHighlight || null,
          badgeLetter: v.badgeLetter || null,
          badgeBg: v.badgeBg || null,
          plateColor: v.plateColor || null,
          compact: !!v.compact,
          windowColor: v.windowColor || null,
          windshieldColor: v.windshieldColor || null,
          headlightColor: v.headlightColor || null,
          colors: v.colors || null
        });
      }

      // Pre-compute spans for crowd streams
      const rawStreams = cfg.crowdStreams || [];
      const crowdStreams = [];
      for (let i = 0; i < rawStreams.length; i++) {
        const s = rawStreams[i];
        if (!s) continue;
        const axis = s.axis === 'y' ? 'y' : 'x';
        const minCoord = axis === 'y' ? (s.minY || 0) : (s.minX || 0);
        const maxCoord = axis === 'y' ? (s.maxY || 100) : (s.maxX || 100);
        crowdStreams.push({
          axis: axis,
          count: s.count || 0,
          minX: s.minX || 0,
          maxX: s.maxX || 0,
          minY: s.minY || 0,
          maxY: s.maxY || 0,
          span: Math.max(1, maxCoord - minCoord),
          baseY: s.baseY || 0,
          spreadY: Math.max(1, s.spreadY || 1),
          x: s.x || 0,
          xPositions: s.xPositions || null,
          spans: s.spans || null,
          seed: s.seed || 0,
          minSpeed: typeof s.minSpeed === 'number' ? s.minSpeed : 8,
          speedStep: typeof s.speedStep === 'number' ? s.speedStep : 2.5,
          speedBuckets: Math.max(1, s.speedBuckets || 5),
          coats: s.coats || DEFAULT_COAT_COLORS,
          headCol: s.headCol || '#ecc29a',
          scale: s.scale || 'medium',
          layer: s.layer || 'above',
          staticPoints: s.staticPoints || null
        });
      }

      // Pre-compute spans for watercraft / waterfront movers
      const rawCrafts = cfg.watercraft || [];
      const watercraft = [];
      for (let i = 0; i < rawCrafts.length; i++) {
        const c = rawCrafts[i];
        if (!c) continue;
        const minX = typeof c.minX === 'number' ? c.minX : 0;
        const maxX = typeof c.maxX === 'number' ? c.maxX : 580;
        watercraft.push({
          type: c.type || 'yacht',
          x: typeof c.x === 'number' ? c.x : minX,
          y: c.y || 0,
          minX: minX,
          maxX: maxX,
          span: Math.max(1, maxX - minX),
          speed: typeof c.speed === 'number' ? c.speed : 8,
          dir: c.dir === -1 ? -1 : 1,
          col: c.col || '#ebe4d8',
          shadeCol: c.shadeCol || null,
          sailCol: c.sailCol || '#fff9ed',
          accentCol: c.accentCol || '#ffe08f',
          riderCol: c.riderCol || '#d96452',
          riderCol2: c.riderCol2 || '#5eb0b5',
          bobPhase: typeof c.bobPhase === 'number' ? c.bobPhase : i * 1.7
        });
      }

      return {
        outline: cfg.outline || '#1e1916',
        trafficLanes: cfg.trafficLanes || [],
        pathVehicles: pathVehicles,
        crowdStreams: crowdStreams,
        watercraft: watercraft,
        flickerLights: cfg.flickerLights || [],
        beacons: cfg.beacons || [],
        mediaFacades: cfg.mediaFacades || [],
        fireworks: cfg.fireworks || [],
        wordFireworks: cfg.wordFireworks || null,
        plane: cfg.plane || null,
        weather: cfg.weather || null,
        driftingSprites: cfg.driftingSprites || []
      };
    },

    dispose(prepared) {
      if (!prepared || typeof prepared !== 'object') return;
      // Clear only the prepared object so world configuration arrays remain intact.
      prepared.outline = null;
      prepared.pathVehicles = null;
      prepared.crowdStreams = null;
      prepared.watercraft = null;
      prepared.trafficLanes = null;
      prepared.flickerLights = null;
      prepared.beacons = null;
      prepared.mediaFacades = null;
      prepared.fireworks = null;
      prepared.wordFireworks = null;
      prepared.plane = null;
      prepared.weather = null;
      prepared.driftingSprites = null;
    },

    renderBehind(ctx, elapsed, prepared, cfg, atlas) {
      if (!ctx || !prepared) return;
      const outCol = (cfg && cfg.palette && cfg.palette.outline) ? cfg.palette.outline : prepared.outline;
      const mapW = (cfg && cfg.width) ? cfg.width : 1280;

      if (prepared.watercraft && prepared.watercraft.length > 0) {
        this.renderWatercraft(ctx, elapsed, prepared.watercraft);
      }
      if (prepared.fireworks && prepared.fireworks.length > 0) {
        this.renderFireworks(ctx, elapsed, prepared.fireworks);
      }
      if (prepared.wordFireworks) {
        this.renderWordFireworks(ctx, elapsed, prepared.wordFireworks);
      }
      if (prepared.trafficLanes && prepared.trafficLanes.length > 0) {
        this.renderTrafficLanes(ctx, elapsed, prepared.trafficLanes);
      }
      if (prepared.pathVehicles && prepared.pathVehicles.length > 0) {
        this.renderPathVehicles(ctx, elapsed, prepared.pathVehicles, outCol);
      }
      if (prepared.plane) {
        this.renderDistantPlane(ctx, elapsed, prepared.plane, mapW);
      }
      if (prepared.driftingSprites && prepared.driftingSprites.length > 0 && atlas && atlas.worldSprites) {
        for (let i = 0; i < prepared.driftingSprites.length; i++) {
          const ds = prepared.driftingSprites[i];
          if (ds.layer === 'above') continue;
          const spr = atlas.worldSprites[ds.spriteKey];
          if (spr) this.renderDriftingSprite(ctx, elapsed, spr, ds);
        }
      }
      if (prepared.crowdStreams && prepared.crowdStreams.length > 0) {
        this._renderCrowdByLayer(ctx, elapsed, prepared.crowdStreams, outCol, 'behind');
      }
    },

    renderAbove(ctx, elapsed, prepared, cfg, atlas, isCustomMap) {
      if (!ctx || !prepared) return;
      const outCol = (cfg && cfg.palette && cfg.palette.outline) ? cfg.palette.outline : prepared.outline;
      const mapW = (cfg && cfg.width) ? cfg.width : 1280;
      const mapH = (cfg && cfg.height) ? cfg.height : 720;

      if (!isCustomMap) {
        if (prepared.beacons && prepared.beacons.length > 0) {
          this.renderBlinkingBeacons(ctx, elapsed, prepared.beacons);
        }
        if (prepared.mediaFacades && prepared.mediaFacades.length > 0) {
          this.renderMediaFacades(ctx, elapsed, prepared.mediaFacades);
        }
        if (prepared.crowdStreams && prepared.crowdStreams.length > 0) {
          this._renderCrowdByLayer(ctx, elapsed, prepared.crowdStreams, outCol, 'above');
        }
        if (prepared.driftingSprites && prepared.driftingSprites.length > 0 && atlas && atlas.worldSprites) {
          for (let i = 0; i < prepared.driftingSprites.length; i++) {
            const ds = prepared.driftingSprites[i];
            if (ds.layer !== 'above') continue;
            const spr = atlas.worldSprites[ds.spriteKey];
            if (spr) this.renderDriftingSprite(ctx, elapsed, spr, ds);
          }
        }
      }

      if (prepared.flickerLights && prepared.flickerLights.length > 0) {
        this.renderFlickerLights(ctx, elapsed, prepared.flickerLights);
      }
      if (prepared.weather && prepared.weather.type && prepared.weather.type !== 'none') {
        this.renderWeather(ctx, elapsed, prepared.weather, mapW, mapH);
      }
    },

    renderTrafficLanes(ctx, elapsed, lanes) {
      if (!ctx || !lanes || lanes.length === 0) return;
      const MathUtils = PixelCity.MathUtils;

      for (let i = 0; i < lanes.length; i++) {
        const l = lanes[i];
        const count = l.count || 0;
        if (count <= 0) continue;
        const w = l.w || 2;
        const h = l.h || 1;
        ctx.fillStyle = l.col || '#fce39d';
        for (let c = 0; c < count; c++) {
          const t = (elapsed * l.speed + c / count) % 1;
          const x = Math.round(MathUtils.lerp(l.ax, l.bx, t));
          const y = Math.round(MathUtils.lerp(l.ay, l.by, t));
          ctx.fillRect(x, y, w, h);
        }
      }
    },

    renderPathVehicles(ctx, elapsed, compiledRoutes, outline) {
      if (!ctx || !compiledRoutes || compiledRoutes.length === 0) return;
      const PathUtils = PixelCity.PathUtils;
      if (!PathUtils) return;
      const outCol = outline || '#1e1916';

      for (let i = 0; i < compiledRoutes.length; i++) {
        const r = compiledRoutes[i];
        const compiled = r.compiledPath;
        if (!compiled) continue;

        const count = r.count || 1;
        const spacing = typeof r.spacing === 'number' ? r.spacing : (1 / count);
        const phaseOff = r.phaseOffset || 0;
        const stopWin = r.stopWindow;
        const stopAt = typeof r.stopAt === 'number' ? r.stopAt : 0.5;
        const hasDur = r.duration > 0;

        for (let v = 0; v < count; v++) {
          const rawCycle = hasDur
            ? ((elapsed / r.duration) + phaseOff + v * spacing) % 1
            : ((elapsed * r.speed) + phaseOff + v * spacing) % 1;
          const cycle = rawCycle < 0 ? rawCycle + 1 : rawCycle;

          let pathT = cycle;
          let isStopped = false;
          if (stopWin && stopWin.length >= 2) {
            const s0 = stopWin[0];
            const s1 = stopWin[1];
            if (cycle < s0) {
              pathT = s0 > 0 ? (cycle / s0) * stopAt : stopAt;
            } else if (cycle < s1) {
              pathT = stopAt;
              isStopped = true;
            } else {
              const tail = 1 - s1;
              pathT = tail > 0 ? stopAt + ((cycle - s1) / tail) * (1 - stopAt) : 1;
            }
          }

          if (r.reverse) pathT = 1 - pathT;

          if (r.useSegmentSampling && PathUtils.sampleBySegment) {
            PathUtils.sampleBySegment(compiled, pathT, _pt);
          } else {
            PathUtils.sample(compiled, pathT, _pt);
          }

          const vx = Math.round(_pt.x);
          const vy = Math.round(_pt.y);

          if (r.style === 'bus') {
            drawBusVehicle(ctx, vx, vy, r, isStopped, elapsed, outCol);
          } else if (r.style === 'shuttle') {
            drawShuttleVehicle(ctx, vx, vy, r, outCol);
          } else if (r.style === 'tram') {
            drawTramVehicle(ctx, vx, vy, r, isStopped, elapsed, outCol);
          } else {
            drawCarVehicle(ctx, vx, vy, r, v, outCol);
          }
        }
      }
    },

    _renderCrowdByLayer(ctx, elapsed, streams, outline, targetLayer) {
      const outCol = outline || '#1e1916';
      for (let i = 0; i < streams.length; i++) {
        const s = streams[i];
        const sLayer = s.layer || 'above';
        if (sLayer !== targetLayer) continue;
        this._renderSingleCrowdStream(ctx, elapsed, s, outCol);
      }
    },

    _renderSingleCrowdStream(ctx, elapsed, s, outCol) {
      const coats = s.coats || DEFAULT_COAT_COLORS;
      const coatLen = coats.length;
      const headCol = s.headCol || '#ecc29a';
      const scaleMode = s.scale || 'medium';
      const seedOff = s.seed || 0;
      const minSpd = typeof s.minSpeed === 'number' ? s.minSpeed : 8;
      const spdStep = typeof s.speedStep === 'number' ? s.speedStep : 2.5;
      const buckets = s.speedBuckets || 5;

      if (s.axis === 'y') {
        const xList = s.xPositions;
        const spans = s.spans;
        const baseSpan = s.span || Math.max(1, (s.maxY || 100) - (s.minY || 0));
        const minY = s.minY || 0;
        for (let i = 0; i < s.count; i++) {
          const dir = (i & 1) === 0 ? 1 : -1;
          const span = (spans && spans[i]) ? spans[i] : baseSpan;
          const speed = minSpd + (i % buckets) * spdStep;
          const rawY = (((i * 23 + seedOff) % span) + elapsed * speed * dir) % span;
          const py = Math.round(minY + (rawY < 0 ? rawY + span : rawY));
          const px = xList ? xList[i % xList.length] : s.x;
          const bob = Math.floor(elapsed * 6 + i + seedOff) & 1;
          drawWalkerPixel(ctx, px, py, bob, scaleMode, outCol, headCol, coats[(i + seedOff) % coatLen]);
        }
      } else {
        const minX = s.minX || 0;
        const span = s.span || Math.max(1, (s.maxX || 100) - minX);
        const baseY = s.baseY || 0;
        const spreadY = s.spreadY || 1;
        for (let i = 0; i < s.count; i++) {
          const dir = (i & 1) === 0 ? 1 : -1;
          const speed = minSpd + (i % buckets) * spdStep;
          const rawX = (((i * 23 + seedOff) % span) + elapsed * speed * dir) % span;
          const px = Math.round(minX + (rawX < 0 ? rawX + span : rawX));
          const py = baseY + ((i * 7) % spreadY);
          const bob = Math.floor(elapsed * 6 + i + seedOff) & 1;
          drawWalkerPixel(ctx, px, py, bob, scaleMode, outCol, headCol, coats[(i + seedOff) % coatLen]);
        }
      }

      // Optional standing spectators / shoppers
      const pts = s.staticPoints;
      if (pts && pts.length > 0) {
        for (let k = 0; k < pts.length; k++) {
          const pt = pts[k];
          drawWalkerPixel(ctx, pt[0], pt[1], 0, scaleMode, outCol, headCol, coats[(k + seedOff + 5) % coatLen]);
        }
      }
    },

    renderCrowdStreams(ctx, elapsed, streams, outline) {
      if (!ctx || !streams || streams.length === 0) return;
      const outCol = outline || '#1e1916';
      for (let i = 0; i < streams.length; i++) {
        this._renderSingleCrowdStream(ctx, elapsed, streams[i], outCol);
      }
    },

    renderWatercraft(ctx, elapsed, crafts) {
      if (!ctx || !crafts || crafts.length === 0) return;

      for (let i = 0; i < crafts.length; i++) {
        const c = crafts[i];
        const minX = typeof c.minX === 'number' ? c.minX : 0;
        const span = c.span || Math.max(1, (c.maxX || 580) - minX);
        const dir = c.dir === -1 ? -1 : 1;
        const raw = (c.x - minX + elapsed * c.speed * dir) % span;
        const cx = Math.round(minX + (raw < 0 ? raw + span : raw));
        const cy = Math.round(c.y);
        const type = c.type || 'yacht';

        if (type === 'cyclist') {
          ctx.fillStyle = '#1c1714';
          ctx.fillRect(cx, cy, 4, 2);
          ctx.fillStyle = c.col || '#d96b57';
          ctx.fillRect(cx + 1, cy - 2, 2, 2);
        } else if (type === 'gondola') {
          // Sleek dark canal gondola with upturned prow & seated passenger
          ctx.globalAlpha = 0.35;
          ctx.fillStyle = '#d9f2f0';
          ctx.fillRect(dir > 0 ? cx - 7 : cx + 6, cy + 3, 5, 1);
          ctx.globalAlpha = 1;
          ctx.fillStyle = '#1a1514';
          ctx.fillRect(cx - 5, cy + 1, 11, 2);
          ctx.fillRect(cx - 6, cy, 2, 2);
          ctx.fillRect(cx + 5, cy, 2, 2);
          ctx.fillStyle = c.accentCol || '#d96b57';
          ctx.fillRect(cx - 1, cy - 1, 3, 2);
          ctx.fillStyle = '#f2e0c2';
          ctx.fillRect(dir > 0 ? cx - 4 : cx + 3, cy - 3, 2, 4);
        } else if (type === 'ferry') {
          // Wide illuminated sightseeing river ferry
          ctx.globalAlpha = 0.42;
          ctx.fillStyle = '#e3f7f5';
          ctx.fillRect(dir > 0 ? cx - 13 : cx + 10, cy + 4, 8, 1);
          ctx.globalAlpha = 1;
          ctx.fillStyle = '#1e1916';
          ctx.fillRect(cx - 9, cy - 3, 19, 8);
          ctx.fillStyle = c.col || '#ebe4d8';
          ctx.fillRect(cx - 8, cy + 1, 17, 3);
          ctx.fillStyle = '#334d57';
          ctx.fillRect(cx - 7, cy - 2, 15, 3);
          ctx.fillStyle = c.accentCol || '#ffe08f';
          ctx.fillRect(cx - 5, cy - 1, 3, 2);
          ctx.fillRect(cx - 1, cy - 1, 3, 2);
          ctx.fillRect(cx + 3, cy - 1, 3, 2);
        } else if (type === 'duckBoat') {
          // High-detail 16-bit Pedal Duck Boat with seated couple & paddle splash
          const bob = Math.round(Math.sin(elapsed * 2.8 + c.bobPhase) * 0.8);
          const by = cy + bob;
          const bodyCol = c.col || '#f7f0dc';
          const shadeCol = c.shadeCol || '#cfc4ab';
          const beakCol = c.accentCol || '#e06a3b';
          const splash = Math.floor(elapsed * 6 + i) & 1;

          // Subtle water reflection & frothy rear pedal wake
          ctx.globalAlpha = 0.28;
          ctx.fillStyle = bodyCol;
          ctx.fillRect(cx - 6, cy + 5, 13, 2);
          ctx.globalAlpha = 0.55;
          ctx.fillStyle = '#e8f9fa';
          if (dir > 0) {
            ctx.fillRect(cx - 12 - splash, cy + 3, 5, 1);
            ctx.fillRect(cx - 10, cy + 4, 4, 1);
            ctx.fillRect(cx - 8, cy + 2 - splash, 2, 1);
          } else {
            ctx.fillRect(cx + 8 + splash, cy + 3, 5, 1);
            ctx.fillRect(cx + 7, cy + 4, 4, 1);
            ctx.fillRect(cx + 7, cy + 2 - splash, 2, 1);
          }
          ctx.globalAlpha = 1;

          // Dark outer silhouette of duck body, upturned tail, curved neck & head
          ctx.fillStyle = '#16110e';
          ctx.fillRect(cx - 7, by - 2, 15, 7);
          ctx.fillRect(cx - 6, by - 3, 13, 2);
          if (dir > 0) {
            ctx.fillRect(cx + 3, by - 8, 5, 7);  // neck & head
            ctx.fillRect(cx + 7, by - 6, 4, 3);  // beak outline
            ctx.fillRect(cx - 9, by - 4, 4, 4);  // tail tip
          } else {
            ctx.fillRect(cx - 7, by - 8, 5, 7);  // neck & head
            ctx.fillRect(cx - 10, by - 6, 4, 3); // beak outline
            ctx.fillRect(cx + 6, by - 4, 4, 4);  // tail tip
          }

          // Plump shaded duck body & wing contour
          ctx.fillStyle = shadeCol;
          ctx.fillRect(cx - 6, by + 1, 13, 3);
          ctx.fillStyle = bodyCol;
          ctx.fillRect(cx - 6, by - 1, 13, 3);
          ctx.fillStyle = '#fffbf0';
          ctx.fillRect(cx - 4, by - 1, 7, 1); // sunlit wing ridge

          // Recessed cockpit & two tiny seated couple riders with life vests
          ctx.fillStyle = '#2d3b42';
          ctx.fillRect(cx - 4, by - 3, 7, 3);
          // Rider 1
          ctx.fillStyle = '#ecc29a';
          ctx.fillRect(cx - 3, by - 5, 2, 2);
          ctx.fillStyle = c.riderCol || '#d96452';
          ctx.fillRect(cx - 3, by - 3, 2, 2);
          // Rider 2
          ctx.fillStyle = '#ecc29a';
          ctx.fillRect(cx, by - 5, 2, 2);
          ctx.fillStyle = c.riderCol2 || '#5eb0b5';
          ctx.fillRect(cx, by - 3, 2, 2);

          // Duck neck, head, eye & bright orange beak
          if (dir > 0) {
            ctx.fillStyle = bodyCol;
            ctx.fillRect(cx + 4, by - 7, 3, 6);
            ctx.fillRect(cx - 8, by - 3, 3, 2); // tail
            ctx.fillStyle = '#16110e';
            ctx.fillRect(cx + 6, by - 6, 1, 1); // eye
            ctx.fillStyle = beakCol;
            ctx.fillRect(cx + 7, by - 5, 3, 2); // orange beak
          } else {
            ctx.fillStyle = bodyCol;
            ctx.fillRect(cx - 6, by - 7, 3, 6);
            ctx.fillRect(cx + 6, by - 3, 3, 2); // tail
            ctx.fillStyle = '#16110e';
            ctx.fillRect(cx - 6, by - 6, 1, 1); // eye
            ctx.fillStyle = beakCol;
            ctx.fillRect(cx - 9, by - 5, 3, 2); // orange beak
          }
        } else if (type === 'kayak') {
          // Sleek recreational kayak with animated dipping double-blade paddle & wake
          const stroke = Math.floor(elapsed * 4.5 + i) & 1;
          const hullCol = c.col || '#d96452';
          const riderCol = c.riderCol || '#e8c468';

          // Sparkling trailing wake & paddle splash
          ctx.globalAlpha = 0.55;
          ctx.fillStyle = '#e8f9fa';
          ctx.fillRect(dir > 0 ? cx - 12 : cx + 7, cy + 2, 6, 1);
          ctx.fillRect(cx - 2 + stroke * 4, cy + 3, 2, 1);
          ctx.globalAlpha = 1;

          // Pointed kayak hull with sunlit deck highlight
          ctx.fillStyle = '#16110e';
          ctx.fillRect(cx - 7, cy, 15, 4);
          ctx.fillRect(cx - 9, cy + 1, 19, 2);
          ctx.fillStyle = hullCol;
          ctx.fillRect(cx - 7, cy + 1, 15, 2);
          ctx.fillStyle = '#fff4da';
          ctx.fillRect(cx - 4, cy + 1, 8, 1);

          // Seated paddler with helmet/head & life vest
          ctx.fillStyle = '#16110e';
          ctx.fillRect(cx - 2, cy - 5, 5, 6);
          ctx.fillStyle = '#ecc29a';
          ctx.fillRect(cx - 1, cy - 4, 3, 2);
          ctx.fillStyle = riderCol;
          ctx.fillRect(cx - 1, cy - 2, 3, 3);

          // Animated diagonal double-bladed paddle
          ctx.fillStyle = '#241c18';
          if (stroke === 0) {
            ctx.fillRect(cx - 4, cy - 4, 2, 1);
            ctx.fillRect(cx - 2, cy - 2, 4, 1);
            ctx.fillRect(cx + 2, cy, 2, 2);
            ctx.fillStyle = '#ffe08f';
            ctx.fillRect(cx - 5, cy - 5, 2, 2);
            ctx.fillRect(cx + 3, cy + 1, 2, 2);
          } else {
            ctx.fillRect(cx + 3, cy - 4, 2, 1);
            ctx.fillRect(cx - 2, cy - 2, 4, 1);
            ctx.fillRect(cx - 4, cy, 2, 2);
            ctx.fillStyle = '#ffe08f';
            ctx.fillRect(cx + 4, cy - 5, 2, 2);
            ctx.fillRect(cx - 5, cy + 1, 2, 2);
          }
        } else if (type === 'paddleboard') {
          // Stand-Up Paddleboard (SUP) with standing rider & gentle rowing stroke
          const stroke = Math.floor(elapsed * 3.2 + i) & 1;
          const boardCol = c.col || '#5eb0b5';
          const topCol = c.riderCol || '#f2e0c2';

          // Subtle wake & ripple under board
          ctx.globalAlpha = 0.5;
          ctx.fillStyle = '#e8f9fa';
          ctx.fillRect(dir > 0 ? cx - 10 : cx + 6, cy + 3, 5, 1);
          ctx.fillRect(cx - 5, cy + 3, 10, 1);
          ctx.globalAlpha = 1;

          // Flat SUP board with racing stripe
          ctx.fillStyle = '#16110e';
          ctx.fillRect(cx - 7, cy, 15, 4);
          ctx.fillStyle = boardCol;
          ctx.fillRect(cx - 6, cy + 1, 13, 2);
          ctx.fillStyle = '#fff4da';
          ctx.fillRect(cx - 4, cy + 1, 9, 1);

          // Standing rider (legs, rashguard, head)
          ctx.fillStyle = '#16110e';
          ctx.fillRect(cx - 2, cy - 9, 5, 10);
          ctx.fillStyle = '#241c18';
          ctx.fillRect(cx - 1, cy - 8, 3, 1); // hair
          ctx.fillStyle = '#ecc29a';
          ctx.fillRect(cx - 1, cy - 7, 3, 2); // face
          ctx.fillStyle = topCol;
          ctx.fillRect(cx - 1, cy - 5, 3, 3); // rashguard
          ctx.fillStyle = '#2d4652';
          ctx.fillRect(cx - 1, cy - 2, 3, 2); // boardshorts/legs

          // Tall SUP oar dipping into water
          const oarX = dir > 0 ? cx + 3 + stroke : cx - 4 - stroke;
          ctx.fillStyle = '#593927';
          ctx.fillRect(oarX, cy - 5, 1, 8);
          ctx.fillStyle = '#e3b664';
          ctx.fillRect(oarX, cy + 2, 2, 1);
        } else if (type === 'windsurf') {
          // High-detail Windsurfer with angled striped sunset sail & spray wake
          const bob = Math.round(Math.sin(elapsed * 3.5 + c.bobPhase) * 0.6);
          const by = cy + bob;
          const sailCol = c.sailCol || '#f5e1be';
          const stripeCol = c.accentCol || '#d96452';
          const boardCol = c.col || '#e8c468';

          // Frothy speed wake & water reflection
          ctx.globalAlpha = 0.58;
          ctx.fillStyle = '#e8f9fa';
          ctx.fillRect(dir > 0 ? cx - 12 : cx + 6, cy + 3, 7, 1);
          ctx.fillRect(dir > 0 ? cx - 8 : cx + 5, cy + 2, 4, 1);
          ctx.globalAlpha = 0.22;
          ctx.fillStyle = sailCol;
          ctx.fillRect(cx - 3, cy + 5, 8, 3);
          ctx.globalAlpha = 1;

          // Surfboard hull
          ctx.fillStyle = '#16110e';
          ctx.fillRect(cx - 6, by + 1, 13, 3);
          ctx.fillStyle = boardCol;
          ctx.fillRect(cx - 5, by + 2, 11, 1);

          // Tall curved mast & striped triangular sail
          ctx.fillStyle = '#16110e';
          if (dir > 0) {
            ctx.fillRect(cx + 1, by - 13, 2, 15);
            ctx.fillRect(cx - 4, by - 10, 6, 10);
            ctx.fillStyle = sailCol;
            ctx.fillRect(cx - 3, by - 9, 4, 8);
            ctx.fillRect(cx - 1, by - 12, 2, 3);
            ctx.fillStyle = stripeCol;
            ctx.fillRect(cx - 3, by - 6, 4, 2);
            // Leaning surfer on back side of sail
            ctx.fillStyle = '#16110e';
            ctx.fillRect(cx - 5, by - 6, 3, 7);
            ctx.fillStyle = '#ecc29a';
            ctx.fillRect(cx - 4, by - 5, 2, 2);
            ctx.fillStyle = c.riderCol || '#456b73';
            ctx.fillRect(cx - 4, by - 3, 2, 3);
          } else {
            ctx.fillRect(cx - 2, by - 13, 2, 15);
            ctx.fillRect(cx - 1, by - 10, 6, 10);
            ctx.fillStyle = sailCol;
            ctx.fillRect(cx, by - 9, 4, 8);
            ctx.fillRect(cx, by - 12, 2, 3);
            ctx.fillStyle = stripeCol;
            ctx.fillRect(cx, by - 6, 4, 2);
            // Leaning surfer
            ctx.fillStyle = '#16110e';
            ctx.fillRect(cx + 3, by - 6, 3, 7);
            ctx.fillStyle = '#ecc29a';
            ctx.fillRect(cx + 3, by - 5, 2, 2);
            ctx.fillStyle = c.riderCol || '#456b73';
            ctx.fillRect(cx + 3, by - 3, 2, 3);
          }
        } else if (type === 'jetSki') {
          // Fast river water-scooter with dramatic white rooster-tail spray
          const spray = Math.floor(elapsed * 9 + i) & 1;
          const hullCol = c.col || '#f5e1be';
          const accent = c.accentCol || '#bd4e3a';

          // Rooster-tail spray trail
          ctx.globalAlpha = 0.72;
          ctx.fillStyle = '#fffbf0';
          if (dir > 0) {
            ctx.fillRect(cx - 14 - spray, cy + 2, 8, 1);
            ctx.fillRect(cx - 11, cy + 1 - spray, 5, 2);
            ctx.fillRect(cx - 7, cy - spray, 2, 2);
          } else {
            ctx.fillRect(cx + 7 + spray, cy + 2, 8, 1);
            ctx.fillRect(cx + 7, cy + 1 - spray, 5, 2);
            ctx.fillRect(cx + 6, cy - spray, 2, 2);
          }
          ctx.globalAlpha = 1;

          // Sleek jet-ski hull & leaning rider
          ctx.fillStyle = '#16110e';
          ctx.fillRect(cx - 6, cy - 1, 13, 5);
          ctx.fillStyle = hullCol;
          ctx.fillRect(cx - 5, cy, 11, 3);
          ctx.fillStyle = accent;
          ctx.fillRect(cx - 4, cy + 1, 9, 1);
          // Rider gripping handlebars
          ctx.fillStyle = '#16110e';
          ctx.fillRect(cx - 2, cy - 6, 5, 6);
          ctx.fillStyle = '#ecc29a';
          ctx.fillRect(cx - 1, cy - 5, 3, 2);
          ctx.fillStyle = c.riderCol || '#e8c468';
          ctx.fillRect(cx - 1, cy - 3, 3, 3);
        } else {
          // Upgraded crisp pixel sailboat / yacht with outline, twin sails & wake
          ctx.globalAlpha = 0.45;
          ctx.fillStyle = '#e8f9fa';
          ctx.fillRect(dir > 0 ? cx - 9 : cx + 5, cy + 4, 5, 1);
          ctx.globalAlpha = 1;
          ctx.fillStyle = '#16110e';
          ctx.fillRect(cx - 5, cy + 1, 11, 4);
          ctx.fillStyle = c.col || '#ebe4d8';
          ctx.fillRect(cx - 4, cy + 2, 9, 2);
          ctx.fillStyle = c.accentCol || '#456b73';
          ctx.fillRect(cx - 4, cy + 3, 9, 1);
          // Mast & twin sunlit sails (mainsail + jib)
          ctx.fillStyle = '#241c18';
          ctx.fillRect(cx, cy - 6, 1, 8);
          ctx.fillStyle = c.sailCol || '#fff8de';
          ctx.fillRect(cx + 1, cy - 5, 2, 6);
          ctx.fillRect(cx + 3, cy - 3, 2, 4);
          ctx.fillStyle = '#f5e1be';
          ctx.fillRect(cx - 2, cy - 3, 2, 4);
        }
      }
    },

    renderFlickerLights(ctx, elapsed, lights) {
      if (!ctx || !lights || lights.length === 0) return;
      const ColorUtils = PixelCity.ColorUtils;

      for (let i = 0; i < lights.length; i++) {
        const l = lights[i];
        const baseA = typeof l.baseAlpha === 'number' ? l.baseAlpha : 0.20;
        const amp = typeof l.amp === 'number' ? l.amp : 0.08;
        const speed = typeof l.speed === 'number' ? l.speed : 4.0;
        const phase = typeof l.phase === 'number' ? l.phase : i * 1.7;
        const flicker = Math.max(0.02, Math.min(1, baseA + amp * Math.sin(elapsed * speed + phase)));

        const w = l.w || 16;
        const h = l.h || 14;
        const ox = Math.round(l.x - (w * 0.5) + 1);
        const oy = Math.round(l.y - (h * 0.5));
        const col = l.col || '#ffe08f';

        if (ColorUtils && ColorUtils.fillRectAlpha) {
          ColorUtils.fillRectAlpha(ctx, ox, oy, w, h, col, flicker);
        } else {
          ctx.globalAlpha = flicker;
          ctx.fillStyle = col;
          ctx.fillRect(ox, oy, w, h);
        }

        if (l.innerCol !== false) {
          const iw = l.innerW || Math.max(4, Math.floor(w * 0.5));
          const ih = l.innerH || Math.max(3, Math.floor(h * 0.43));
          const iox = Math.round(l.x - (iw * 0.5) + 1);
          const ioy = Math.round(l.y - (ih * 0.5));
          const innerAlpha = Math.min(1, flicker + (typeof l.innerBoost === 'number' ? l.innerBoost : 0.22));
          const innerCol = l.innerCol || '#fff2c2';
          if (ColorUtils && ColorUtils.fillRectAlpha) {
            ColorUtils.fillRectAlpha(ctx, iox, ioy, iw, ih, innerCol, innerAlpha);
          } else {
            ctx.globalAlpha = innerAlpha;
            ctx.fillStyle = innerCol;
            ctx.fillRect(iox, ioy, iw, ih);
          }
        }
      }
      ctx.globalAlpha = 1;
    },

    renderBlinkingBeacons(ctx, elapsed, beacons) {
      if (!ctx || !beacons || beacons.length === 0) return;

      for (let i = 0; i < beacons.length; i++) {
        const b = beacons[i];
        const speed = typeof b.speed === 'number' ? b.speed : 3.4;
        const phase = typeof b.phase === 'number' ? b.phase : 0;
        const threshold = typeof b.threshold === 'number' ? b.threshold : 0.15;
        if (Math.sin(elapsed * speed + phase) <= threshold) continue;

        const gSz = b.glowSize || 10;
        const cSz = b.coreSize || 4;
        const gx = Math.round(b.x - gSz * 0.5);
        const gy = Math.round(b.y - gSz * 0.5);
        const cx = Math.round(b.x - cSz * 0.5);
        const cy = Math.round(b.y - cSz * 0.5);

        ctx.globalAlpha = typeof b.glowAlpha === 'number' ? b.glowAlpha : 0.38;
        ctx.fillStyle = b.glowCol || '#ff5c4a';
        ctx.fillRect(gx, gy, gSz, gSz);

        ctx.globalAlpha = 1;
        ctx.fillStyle = b.coreCol || '#ff6b57';
        ctx.fillRect(cx, cy, cSz, cSz);
      }
      ctx.globalAlpha = 1;
    },

    renderMediaFacades(ctx, elapsed, facades) {
      if (!ctx || !facades || facades.length === 0) return;
      const ColorUtils = PixelCity.ColorUtils;
      const lutMain = (ColorUtils && ColorUtils.HUE_LUT_64) ? ColorUtils.HUE_LUT_64 : null;
      const lutBright = (ColorUtils && ColorUtils.HUE_LUT_BRIGHT_64) ? ColorUtils.HUE_LUT_BRIGHT_64 : null;
      if (!lutMain || !lutBright) return;

      for (let i = 0; i < facades.length; i++) {
        const f = facades[i];
        const cx = Math.round(f.cx);
        const topY = Math.round(f.topY);
        const baseY = Math.round(f.baseY);
        const spanY = Math.max(10, baseY - topY);
        const topHalfW = typeof f.topHalfW === 'number' ? f.topHalfW : 7;
        const bottomHalfW = typeof f.bottomHalfW === 'number' ? f.bottomHalfW : 22;
        const bandStep = Math.max(4, Math.round(f.bandStep || 8));
        const bandH = Math.max(1, Math.round(f.bandH || 3));
        const hueSpeed = typeof f.speed === 'number' ? f.speed : 5.7;
        const waveSpeed = typeof f.waveSpeed === 'number' ? f.waveSpeed : 42;
        const mainAlpha = typeof f.mainAlpha === 'number' ? f.mainAlpha : 0.42;
        const hiAlpha = typeof f.hiAlpha === 'number' ? f.hiAlpha : 0.72;
        const waveRadius = typeof f.waveRadius === 'number' ? f.waveRadius : 22;

        const hueIdx = Math.floor(elapsed * hueSpeed) & 63;
        const hiIdx = (hueIdx + 7) & 63;
        const crownIdx = (hueIdx + 4) & 63;
        const colMain = lutMain[hueIdx];
        const colHi = lutBright[hiIdx];
        const waveY = baseY - ((elapsed * waveSpeed) % Math.max(20, spanY - 16));

        // Horizontal facade light bands with rising/falling bright pulse
        for (let fy = topY + 18; fy < baseY - 4; fy += bandStep) {
          const frac = (fy - topY) / spanY;
          const halfW = Math.max(4, Math.floor(topHalfW + frac * (bottomHalfW - topHalfW)));
          const isWave = Math.abs(fy - waveY) < waveRadius;
          ctx.globalAlpha = isWave ? hiAlpha : mainAlpha;
          ctx.fillStyle = isWave ? colHi : colMain;
          ctx.fillRect(cx - halfW + 2, fy + 2, Math.max(4, halfW * 2 - 4), bandH);
        }

        // Optional crown glow
        if (f.crownGlow !== false) {
          ctx.globalAlpha = 0.24;
          ctx.fillStyle = lutBright[crownIdx];
          ctx.fillRect(cx - 13, topY + 4, 26, 20);
        }

        // Optional stepped water reflections below facade
        if (typeof f.reflectionY === 'number') {
          const ry = Math.round(f.reflectionY);
          const rw = Math.round(f.reflectionW || 28);
          ctx.globalAlpha = 0.34;
          ctx.fillStyle = colMain;
          ctx.fillRect(cx - Math.floor(rw * 0.5), ry, rw, 3);
          ctx.fillRect(cx - Math.floor(rw * 0.36), ry + 8, Math.max(6, Math.floor(rw * 0.72)), 2);
          ctx.fillRect(cx - Math.floor(rw * 0.22), ry + 16, Math.max(4, Math.floor(rw * 0.44)), 2);
        }
      }
      ctx.globalAlpha = 1;
    },

    renderFireworks(ctx, elapsed, bursts) {
      if (!ctx || !bursts || bursts.length === 0) return;
      const MathUtils = PixelCity.MathUtils;
      const fwTwinkle = Math.floor(elapsed * 18);

      for (let b = 0; b < bursts.length; b++) {
        const br = bursts[b];
        const period = br.period || 4.8;
        const offset = br.offset || 0;
        const launchY = typeof br.launchY === 'number' ? br.launchY : 268;
        const maxR = br.maxR || 44;
        const innerCol = br.inner || '#ffffff';
        const glowHex = br.glowCol || br.col;
        const cycle = (elapsed + offset) % period;

        if (cycle < 0.52) {
          // Rising golden comet with sparking tail
          const rt = cycle / 0.52;
          const ry = Math.round(MathUtils.lerp(launchY, br.cy, rt));
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(br.cx, ry, 2, 4);
          ctx.fillStyle = '#ffe27a';
          ctx.fillRect(br.cx, ry + 4, 2, 7);
          ctx.globalAlpha = 0.55;
          ctx.fillStyle = '#ffc670';
          ctx.fillRect(br.cx - 1 + ((fwTwinkle + b) % 3), ry + 12, 2, 6);
          ctx.globalAlpha = 1;
        } else if (cycle < 2.95) {
          const p = (cycle - 0.52) / 2.43;
          const ease = Math.pow(p, 0.58);
          const rOuter = Math.round(6 + ease * maxR);
          const rMid = Math.round(rOuter * 0.68);
          const rInner = Math.round(rOuter * 0.38);
          const grav = p * p * 18;

          // Soft atmospheric flash bloom on detonation (Zero-GC globalAlpha + hex)
          if (p < 0.38) {
            const gR = Math.round(rOuter * 0.85);
            ctx.globalAlpha = 0.20;
            ctx.fillStyle = glowHex;
            ctx.fillRect(br.cx - gR, br.cy - Math.round(gR * 0.65), gR * 2, Math.round(gR * 1.3));
            ctx.globalAlpha = 1;
          }

          // 16-spoke outer chrysanthemum ring with 2-step comet tails
          const szOuter = p < 0.45 ? 3 : 2;
          for (let k = 0; k < 16; k++) {
            const cosA = COS16[k];
            const sinA = SIN16[k];
            const px = Math.round(br.cx + cosA * rOuter);
            const py = Math.round(br.cy + sinA * rOuter + grav);
            if (p < 0.86 || ((k + fwTwinkle) % 3 !== 0)) {
              ctx.fillStyle = ((k + fwTwinkle) % 5 === 0 && p > 0.3) ? '#ffffff' : br.col;
              ctx.fillRect(px, py, szOuter, szOuter);
            }
            if (p < 0.78) {
              const rT1 = rOuter > 5 ? rOuter - 5 : 0;
              ctx.fillStyle = br.mid;
              ctx.fillRect(Math.round(br.cx + cosA * rT1), Math.round(br.cy + sinA * rT1 + grav * 0.82), 2, 2);
            }
            if (p < 0.62) {
              const rT2 = rOuter > 10 ? rOuter - 10 : 0;
              ctx.globalAlpha = 0.65;
              ctx.fillStyle = '#fff0b9';
              ctx.fillRect(Math.round(br.cx + cosA * rT2), Math.round(br.cy + sinA * rT2 + grav * 0.65), 1, 1);
              ctx.globalAlpha = 1;
            }
          }

          // 12-spoke complementary mid-ring
          if (p < 0.82) {
            ctx.fillStyle = br.mid;
            for (let k = 0; k < 12; k++) {
              ctx.fillRect(
                Math.round(br.cx + COS12[k] * rMid),
                Math.round(br.cy + SIN12[k] * rMid + grav * 0.72),
                2, 2
              );
            }
          }

          // 8-spoke inner white-gold pistil core
          if (p < 0.65) {
            ctx.fillStyle = innerCol;
            for (let k = 0; k < 8; k++) {
              ctx.fillRect(
                Math.round(br.cx + COS8[k] * rInner),
                Math.round(br.cy + SIN8[k] * rInner + grav * 0.48),
                2, 2
              );
            }
          }

          // Shimmering falling willow crackle droplets
          if (p > 0.35) {
            const cp = (p - 0.35) / 0.65;
            for (let k = 0; k < 10; k++) {
              if (((k * 3 + fwTwinkle + b) & 1) === 0) continue;
              const cr = rOuter * (0.72 + (k % 3) * 0.14);
              ctx.fillStyle = (k & 1) === 0 ? '#fff7c2' : br.col;
              ctx.fillRect(
                Math.round(br.cx + COS10[k] * cr),
                Math.round(br.cy + SIN10[k] * cr + grav + cp * 14),
                2, 2
              );
            }
          }

          // Crisp starburst cross flash at detonation core
          if (p < 0.24) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(br.cx - 3, br.cy - 3, 7, 7);
            ctx.fillRect(br.cx - 8, br.cy, 17, 1);
            ctx.fillRect(br.cx, br.cy - 8, 1, 17);
            ctx.fillStyle = br.mid;
            ctx.fillRect(br.cx - 5, br.cy - 5, 2, 2);
            ctx.fillRect(br.cx + 4, br.cy - 5, 2, 2);
            ctx.fillRect(br.cx - 5, br.cy + 4, 2, 2);
            ctx.fillRect(br.cx + 4, br.cy + 4, 2, 2);
          }

          // Optional layered water reflections below burst
          if (typeof br.reflectionY === 'number') {
            const reflW = Math.max(6, Math.round(26 * (1 - p * 0.75)));
            const reflY = Math.round(br.reflectionY);
            ctx.fillStyle = br.col;
            ctx.fillRect(br.cx - Math.floor(reflW * 0.5), reflY, reflW, 2);
            ctx.fillStyle = br.mid;
            ctx.fillRect(br.cx - Math.floor(reflW / 3), reflY + 3, Math.max(4, Math.floor(reflW * 0.65)), 1);
          }
        }
      }
      ctx.globalAlpha = 1;
    },

    renderWordFireworks(ctx, elapsed, wordCfg) {
      if (!ctx || !wordCfg || !wordCfg.shows || wordCfg.shows.length === 0) return;
      const PixelFont = PixelCity.PixelFont;
      const MathUtils = PixelCity.MathUtils;
      if (!PixelFont) return;

      const dur = wordCfg.duration || 7.4;
      const cycle = elapsed % dur;
      const showIdx = Math.floor(elapsed / dur) % wordCfg.shows.length;
      const show = wordCfg.shows[showIdx];
      if (!show || !show.lines || show.lines.length === 0) return;

      const cx = Math.round(wordCfg.cx);
      const cy = Math.round(wordCfg.cy);
      const launchY = typeof wordCfg.launchY === 'number' ? wordCfg.launchY : 268;

      if (cycle < 0.65) {
        const rt = cycle / 0.65;
        const ry = Math.round(MathUtils.lerp(launchY, cy, rt));
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx, ry, 3, 6);
        ctx.fillStyle = show.main || '#ffe66d';
        ctx.fillRect(cx, ry + 7, 3, 9);
      } else if (cycle < 5.6) {
        const p = (cycle - 0.65) / 4.95;
        const spread = p * 5.2 > 1 ? 1 : p * 5.2;
        const driftY = Math.round(p * p * 10);
        const scale = wordCfg.scale || 4;
        const charGap = typeof wordCfg.charGap === 'number' ? wordCfg.charGap : 7;
        const lineStep = wordCfg.lineStep || 30;
        const spaceW = typeof wordCfg.spaceWidth === 'number' ? wordCfg.spaceWidth : 12;
        const customGlyphs = wordCfg.customGlyphs || null;
        const twinkle = Math.floor(elapsed * 14);
        const lines = show.lines;
        const mainCol = show.main || '#ffe66d';
        const edgeCol = show.edge || '#5c2014';
        const hiCol = show.hi || '#ffffff';
        const haloCol = show.halo || '#7ef5eb';

        // Expanding elliptical festival sparkle ring on detonation
        if (p < 0.42) {
          const hp = p / 0.42;
          const rx = Math.round(92 + hp * 96);
          const ry = Math.round(34 + hp * 36);
          const sz = hp < 0.55 ? 3 : 2;
          for (let k = 0; k < 20; k++) {
            const sx = Math.round(cx + COS20[k] * rx);
            const sy = Math.round(cy + SIN20[k] * ry + hp * 8);
            ctx.fillStyle = ((k + twinkle) % 3 === 0) ? '#ffffff' : ((k & 1) === 0 ? mainCol : haloCol);
            ctx.fillRect(sx, sy, sz, sz);
          }
        }

        const totalBlockH = (lines.length - 1) * lineStep;
        const baseTopY = Math.round(cy - totalBlockH * 0.5 - scale * 2.5) + driftY;

        for (let li = 0; li < lines.length; li++) {
          const text = lines[li];
          const lineW = PixelFont.measureWidth(text, scale, charGap, customGlyphs, spaceW);
          let curX = Math.round(cx - lineW * 0.5);
          const lineY = baseTopY + li * lineStep;

          for (let ci = 0; ci < text.length; ci++) {
            const ch = text[ci];
            if (ch === ' ') {
              curX += spaceW + charGap;
              continue;
            }
            const glyph = PixelFont.getGlyph(ch, customGlyphs);
            if (!glyph) {
              curX += spaceW + charGap;
              continue;
            }
            const rows = glyph.length;
            const cols = glyph[0].length;

            // Two-pass crisp sky-writing: Pass 0 dark edge rim, Pass 1 sparkling core
            for (let pass = 0; pass < 2; pass++) {
              for (let r = 0; r < rows; r++) {
                const row = glyph[r];
                for (let c = 0; c < cols; c++) {
                  if (row[c] !== '#') continue;
                  if (p > 0.80 && ((ci * 7 + r * 5 + c * 3 + twinkle) & 3) === 0) continue;
                  const targetX = curX + c * scale;
                  const targetY = lineY + r * scale;
                  const px = Math.round(MathUtils.lerp(cx, targetX, spread));
                  const py = Math.round(MathUtils.lerp(cy, targetY, spread));
                  if (pass === 0) {
                    ctx.fillStyle = edgeCol;
                    ctx.fillRect(px - 1, py - 1, scale + 2, scale + 2);
                  } else {
                    ctx.fillStyle = ((r + c + twinkle) % 6 === 0) ? hiCol : mainCol;
                    ctx.fillRect(px, py, scale, scale);
                  }
                }
              }
            }
            curX += cols * scale + charGap;
          }
        }
      }
    },

    /**
     * Reusable Strict Zero-GC 16-bit Commercial Airliner Renderer.
     * Drawn centered around (cx, cy); facing = 1 (right) or -1 (left).
     * Includes tapered nose/tail, swept vertical tail fin with airline emblem,
     * cockpit windshield, glowing cabin window row, swept wing + winglet,
     * turbofan engine nacelle, optional landing gear, and blinking strobe/headlight.
     */
    drawDetailedAirliner(ctx, cx, cy, facing, pitchRad, tailCol, stripeCol, showGear, strobeOn, showHeadlight) {
      if (!ctx) return;
      const dir = facing === -1 ? -1 : 1;
      const tCol = tailCol || '#559fd4';
      const sCol = stripeCol || '#72b8e8';

      ctx.save();
      ctx.translate(Math.round(cx), Math.round(cy));
      if (pitchRad) ctx.rotate(pitchRad);
      if (dir < 0) ctx.scale(-1, 1);

      // 1. Far-side upper wing peeking slightly above fuselage back
      ctx.fillStyle = '#16110e';
      ctx.fillRect(-5, -5, 10, 3);
      ctx.fillStyle = '#9aa8ad';
      ctx.fillRect(-4, -4, 8, 2);

      // 2. Swept Vertical Tail Stabilizer (rear left, x: -16..-9, y: -11..-2)
      ctx.fillStyle = '#16110e';
      ctx.beginPath();
      ctx.moveTo(-14, -2);
      ctx.lineTo(-17, -11);
      ctx.lineTo(-12, -11);
      ctx.lineTo(-7, -2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = tCol;
      ctx.beginPath();
      ctx.moveTo(-13, -2);
      ctx.lineTo(-15, -10);
      ctx.lineTo(-12, -10);
      ctx.lineTo(-8, -2);
      ctx.closePath();
      ctx.fill();
      // Crisp sunlit leading edge of tail fin & airline tail emblem dot
      ctx.fillStyle = '#f2f5f7';
      ctx.fillRect(-13, -9, 1, 5);
      ctx.fillStyle = '#e04f3e';
      ctx.fillRect(-14, -7, 2, 2);
      ctx.fillStyle = '#fff8de';
      ctx.fillRect(-13, -7, 1, 1);

      // Swept horizontal tailplane stabilizer
      ctx.fillStyle = '#16110e';
      ctx.fillRect(-17, -2, 6, 3);
      ctx.fillStyle = '#b4c0c4';
      ctx.fillRect(-16, -1, 4, 1);

      // 3. Tapered Aerodynamic Fuselage (x: -14..+16, y: -4..+2)
      ctx.fillStyle = '#16110e';
      ctx.fillRect(-14, -3, 27, 6);
      ctx.fillRect(-11, -4, 22, 1);
      ctx.fillRect(13, -2, 4, 4);
      ctx.fillRect(16, -1, 2, 2);

      // Bright sunlit top crown, crisp white main body & shaded metallic belly
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-11, -3, 22, 1);
      ctx.fillStyle = '#edf1f2';
      ctx.fillRect(-13, -2, 26, 3);
      ctx.fillRect(13, -1, 3, 2);
      ctx.fillStyle = '#9aa8ad';
      ctx.fillRect(-12, 1, 24, 1);

      // Signature airline cheatline stripe along lower fuselage
      ctx.fillStyle = sCol;
      ctx.fillRect(-12, 0, 23, 1);

      // Tinted multi-pane cockpit windshield (x: +11..+14, y: -3..-1)
      ctx.fillStyle = '#1c3340';
      ctx.fillRect(11, -3, 4, 2);
      ctx.fillStyle = '#80c8cf';
      ctx.fillRect(12, -3, 2, 1);

      // Crisp row of warm glowing passenger cabin windows (x: -9..+9)
      ctx.fillStyle = '#243a47';
      for (let wx = -9; wx <= 8; wx += 3) {
        ctx.fillRect(wx, -2, 2, 1);
      }
      ctx.fillStyle = '#ffe08f';
      for (let wx = -9; wx <= 8; wx += 3) {
        ctx.fillRect(wx, -2, 1, 1);
      }

      // 4. Optional Deployed Nose & Main Landing Gear (on runway / parked at gate)
      if (showGear) {
        ctx.fillStyle = '#16110e';
        ctx.fillRect(11, 2, 2, 3); // nose gear strut + tire
        ctx.fillRect(-2, 2, 3, 3); // main gear strut + bogie wheels
        ctx.fillStyle = '#9aa8ad';
        ctx.fillRect(11, 2, 1, 2);
        ctx.fillRect(-1, 2, 1, 2);
      }

      // 5. Swept Near-Side Main Wing, Upturned Winglet & Under-Wing Turbofan Engine Pod
      ctx.fillStyle = '#16110e';
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.lineTo(-4, 5);
      ctx.lineTo(-9, 5);
      ctx.lineTo(-2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#cfd8db';
      ctx.beginPath();
      ctx.moveTo(3, 0);
      ctx.lineTo(-4, 4);
      ctx.lineTo(-7, 4);
      ctx.lineTo(-1, 0);
      ctx.closePath();
      ctx.fill();
      // Wingtip upturned winglet painted in airline tail color
      ctx.fillStyle = tCol;
      ctx.fillRect(-8, 2, 2, 3);

      // Turbofan Jet Engine Nacelle slung beneath wing (x: -1..+5, y: +1..+4)
      ctx.fillStyle = '#16110e';
      ctx.fillRect(-1, 1, 6, 4);
      ctx.fillStyle = '#d4dde0';
      ctx.fillRect(0, 2, 4, 2);
      ctx.fillStyle = '#47565e';
      ctx.fillRect(4, 2, 1, 2); // dark front turbofan intake rim

      // 6. Blinking Navigation & Anti-Collision Strobe Lights + Forward Landing Headlight
      if (strobeOn) {
        ctx.fillStyle = '#ff5c4d';
        ctx.fillRect(-8, 4, 2, 1); // red wingtip nav light
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-14, -11, 2, 1); // tail strobe flash
      }
      if (showHeadlight) {
        ctx.globalAlpha = 0.42;
        ctx.fillStyle = '#fff5bd';
        ctx.fillRect(17, -1, 6, 3);
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(16, -1, 2, 2);
      }

      ctx.restore();
    },

    renderDistantPlane(ctx, elapsed, planeCfg, mapWidth) {
      if (!ctx || !planeCfg) return;
      const w = (mapWidth || 1280) + 120;
      const dir = planeCfg.dir === -1 ? -1 : 1;
      const raw = (planeCfg.x + elapsed * planeCfg.speed * dir) % w;
      const px = Math.round((raw < 0 ? raw + w : raw) - 60);
      const py = Math.round(planeCfg.y + Math.sin(elapsed * 0.9) * 1.2);

      // Soft dual-engine high-altitude contrail ribbons fading behind the airliner
      const trailBaseAlpha = typeof planeCfg.trailAlpha === 'number' ? planeCfg.trailAlpha : 0.36;
      ctx.fillStyle = planeCfg.trailCol || '#fff5e0';
      ctx.globalAlpha = trailBaseAlpha;
      ctx.fillRect(dir > 0 ? px - 42 : px + 14, py, 26, 1);
      ctx.fillRect(dir > 0 ? px - 36 : px + 14, py + 2, 20, 1);
      ctx.globalAlpha = trailBaseAlpha * 0.45;
      ctx.fillRect(dir > 0 ? px - 68 : px + 40, py, 28, 1);
      ctx.fillRect(dir > 0 ? px - 60 : px + 34, py + 2, 24, 1);
      ctx.globalAlpha = 1;

      // Detailed 16-bit commercial airliner cruising across the sunset sky
      const strobeOn = Math.sin(elapsed * 6.2) > 0.25;
      this.drawDetailedAirliner(
        ctx, px, py, dir, 0,
        planeCfg.tailCol || '#559fd4',
        planeCfg.stripeCol || '#72b8e8',
        false, strobeOn, false
      );
    },

    renderDriftingSprite(ctx, elapsed, sprite, cfg) {
      if (!ctx || !sprite || !cfg) return;
      const MathUtils = PixelCity.MathUtils;
      const minX = typeof cfg.minX === 'number' ? cfg.minX : 0;
      const maxX = typeof cfg.maxX === 'number' ? cfg.maxX : 300;
      const baseY = typeof cfg.baseY === 'number' ? cfg.baseY : 70;
      const speedX = typeof cfg.speedX === 'number' ? cfg.speedX : 0.095;
      const speedY = typeof cfg.speedY === 'number' ? cfg.speedY : 0.75;
      const ampY = typeof cfg.ampY === 'number' ? cfg.ampY : 6;
      const phase = typeof cfg.phase === 'number' ? cfg.phase : 0;

      const t = 0.5 - 0.5 * Math.cos(elapsed * speedX + phase);
      const bx = Math.round(MathUtils.lerp(minX, maxX, t));
      const by = Math.round(baseY + Math.sin(elapsed * speedY + phase) * ampY);
      ctx.drawImage(sprite, bx, by);
    },

    renderWeather(ctx, elapsed, weatherCfg, width, height) {
      if (!ctx || !weatherCfg || !weatherCfg.type || weatherCfg.type === 'none') return;
      const MathUtils = PixelCity.MathUtils;
      const W = Math.max(1, Math.round(width || 1280));
      const H = Math.max(1, Math.round(height || 720));
      const type = weatherCfg.type;
      const count = weatherCfg.count || 64;
      const speed = typeof weatherCfg.speed === 'number' ? weatherCfg.speed : 1.0;

      if (type === 'rain') {
        const col = weatherCfg.color || '#cde3eb';
        const wind = typeof weatherCfg.wind === 'number' ? weatherCfg.wind : -45;
        const fallSpeed = 290 * speed;
        ctx.fillStyle = col;
        ctx.globalAlpha = typeof weatherCfg.alpha === 'number' ? weatherCfg.alpha : 0.45;
        for (let i = 0; i < count; i++) {
          const sx = MathUtils.hash2D(i * 11, 31) * W;
          const sy = MathUtils.hash2D(i * 17, 53) * H;
          const rawX = (sx + elapsed * wind) % W;
          const rawY = (sy + elapsed * fallSpeed * (0.85 + (i % 4) * 0.1)) % H;
          const rx = Math.round(rawX < 0 ? rawX + W : rawX);
          const ry = Math.round(rawY < 0 ? rawY + H : rawY);
          // Stepped 1px diagonal pixel rain streak
          ctx.fillRect(rx, ry, 1, 4);
          ctx.fillRect(rx - 1, ry + 4, 1, 4);
        }
        ctx.globalAlpha = 1;
      } else if (type === 'snow') {
        const col = weatherCfg.color || '#f5f8ff';
        const fallSpeed = 28 * speed;
        ctx.fillStyle = col;
        for (let i = 0; i < count; i++) {
          const sx = MathUtils.hash2D(i * 13, 19) * W;
          const sy = MathUtils.hash2D(i * 29, 41) * H;
          const sway = Math.sin(elapsed * 1.4 + i) * 14;
          const rawX = (sx + sway + elapsed * 8) % W;
          const rawY = (sy + elapsed * fallSpeed * (0.7 + (i % 4) * 0.16)) % H;
          const rx = Math.round(rawX < 0 ? rawX + W : rawX);
          const ry = Math.round(rawY < 0 ? rawY + H : rawY);
          const sz = (i % 4 === 0) ? 2 : 1;
          ctx.globalAlpha = (i % 3 === 0) ? 0.85 : 0.60;
          ctx.fillRect(rx, ry, sz, sz);
        }
        ctx.globalAlpha = 1;
      } else if (type === 'petals') {
        const cols = (weatherCfg.colors && weatherCfg.colors.length > 0) ? weatherCfg.colors : DEFAULT_PETAL_COLORS;
        const colLen = cols.length;
        const fallSpeed = 24 * speed;
        const driftX = typeof weatherCfg.wind === 'number' ? weatherCfg.wind : 26;
        const flipTick = Math.floor(elapsed * 5);

        for (let i = 0; i < count; i++) {
          const sx = MathUtils.hash2D(i * 7, 73) * W;
          const sy = MathUtils.hash2D(i * 23, 97) * H;
          const sway = Math.sin(elapsed * 2.1 + i * 1.3) * 18;
          const rawX = (sx + elapsed * driftX + sway) % W;
          const rawY = (sy + elapsed * fallSpeed * (0.75 + (i % 5) * 0.12)) % H;
          const rx = Math.round(rawX < 0 ? rawX + W : rawX);
          const ry = Math.round(rawY < 0 ? rawY + H : rawY);
          const flat = ((flipTick + i) & 1) === 0;
          ctx.fillStyle = cols[i % colLen];
          ctx.fillRect(rx, ry, flat ? 3 : 2, flat ? 2 : 3);
        }
      } else if (type === 'mist') {
        const col = weatherCfg.color || '#e8e4dc';
        const bands = Math.min(18, Math.max(4, weatherCfg.count || 8));
        const minY = typeof weatherCfg.minY === 'number' ? weatherCfg.minY : Math.floor(H * 0.45);
        const bandSpanY = Math.max(20, H - minY);
        ctx.fillStyle = col;
        for (let i = 0; i < bands; i++) {
          const bw = 140 + (i % 4) * 70;
          const bh = 8 + (i % 3) * 4;
          const dir = (i & 1) === 0 ? 1 : -1;
          const sp = (10 + (i % 4) * 5) * speed;
          const spanW = W + bw;
          const rawX = (MathUtils.hash2D(i * 19, 61) * spanW + elapsed * sp * dir) % spanW;
          const rx = Math.round((rawX < 0 ? rawX + spanW : rawX) - bw);
          const ry = Math.round(minY + MathUtils.hash2D(i * 37, 83) * bandSpanY);
          ctx.globalAlpha = typeof weatherCfg.alpha === 'number' ? weatherCfg.alpha : 0.14;
          ctx.fillRect(rx, ry, bw, bh);
        }
        ctx.globalAlpha = 1;
      } else if (type === 'fireflies') {
        const cols = (weatherCfg.colors && weatherCfg.colors.length > 0) ? weatherCfg.colors : DEFAULT_FIREFLY_COLORS;
        const colLen = cols.length;
        const minX = typeof weatherCfg.minX === 'number' ? weatherCfg.minX : 0;
        const spanX = Math.max(10, (typeof weatherCfg.maxX === 'number' ? weatherCfg.maxX : W) - minX);
        const minY = typeof weatherCfg.minY === 'number' ? weatherCfg.minY : Math.floor(H * 0.4);
        const spanY = Math.max(10, (typeof weatherCfg.maxY === 'number' ? weatherCfg.maxY : H) - minY);

        for (let i = 0; i < count; i++) {
          const pulse = 0.5 + 0.5 * Math.sin(elapsed * (2.2 + (i % 4) * 0.6) + i * 2.3);
          if (pulse < 0.25) continue;
          const bx = minX + MathUtils.hash2D(i * 11, 101) * spanX;
          const by = minY + MathUtils.hash2D(i * 17, 131) * spanY;
          const fx = Math.round(bx + Math.sin(elapsed * 0.9 * speed + i) * 14);
          const fy = Math.round(by + Math.cos(elapsed * 1.1 * speed + i * 1.7) * 9);
          const col = cols[i % colLen];

          ctx.globalAlpha = pulse * 0.30;
          ctx.fillStyle = col;
          ctx.fillRect(fx - 2, fy - 2, 5, 5);
          ctx.globalAlpha = pulse * 0.92;
          ctx.fillRect(fx, fy, 2, 2);
        }
        ctx.globalAlpha = 1;
      }
    }
  };

  PixelCity.EffectsKit = EffectsKit;
})(window);
