/* Zero-GC Hafezieh live layer: expanding rain rings in the courtyard puddles,
   splash ticks on the flagstones and steps, drips running off the scalloped
   dome skirt, a slow glint sliding down the wet slate dome, and soft rain
   haze drifting across the Zagros ridges. */
(function (global) {
  'use strict';

  const PC = global.PixelCity;
  const world = PC.Worlds['shiraz-hafezieh'];
  const round = Math.round;
  const hash = PC.MathUtils.hash2D;

  // Puddle ripple sites: [x, y, maxRadius] (pre-allocated)
  const RIPPLE_COUNT = 22;
  const ripples = new Int16Array(RIPPLE_COUNT * 3);
  const PUDDLES = new Int16Array([300, 690, 70, 520, 664, 60, 870, 690, 90, 1000, 640, 50, 220, 660, 40, 760, 610, 54]);
  for (let i = 0; i < RIPPLE_COUNT; i++) {
    const p = (i % 6) * 3;
    ripples[i * 3] = PUDDLES[p] + round((hash(i, 3) - 0.5) * PUDDLES[p + 2] * 1.4);
    ripples[i * 3 + 1] = PUDDLES[p + 1] + round((hash(i, 5) - 0.5) * 6);
    ripples[i * 3 + 2] = 5 + round(hash(i, 7) * 6);
  }

  // Splash ticks scattered over the courtyard and the terrace steps
  const SPLASH_COUNT = 46;
  const splashes = new Int16Array(SPLASH_COUNT * 2);
  for (let i = 0; i < SPLASH_COUNT; i++) {
    splashes[i * 2] = round(hash(i, 11) * 1260) + 10;
    splashes[i * 2 + 1] = 480 + round(hash(i, 13) * 236);
  }

  // Drip points along the dome skirt (global y of the scallop tips)
  const DRIP_COUNT = 9;
  const drips = new Int16Array(DRIP_COUNT);
  for (let i = 0; i < DRIP_COUNT; i++) drips[i] = 648 + round(i * 36 + (hash(i, 17) - 0.5) * 10);

  function puddleRings(ctx, t) {
    ctx.fillStyle = '#eef0f0';
    for (let i = 0; i < RIPPLE_COUNT; i++) {
      const phase = (t * 0.9 + hash(i, 19)) % 1;
      const r = 1 + round(phase * ripples[i * 3 + 2]);
      const ry = Math.max(1, r >> 2);
      const x = ripples[i * 3], y = ripples[i * 3 + 1];
      ctx.globalAlpha = 0.75 * (1 - phase);
      ctx.fillRect(x - r, y, 2, 1);
      ctx.fillRect(x + r - 1, y, 2, 1);
      ctx.fillRect(x - (r >> 1), y - ry, r, 1);
      ctx.fillRect(x - (r >> 1), y + ry, r, 1);
    }
    ctx.globalAlpha = 1;
  }

  function splashTicks(ctx, t) {
    ctx.fillStyle = '#f4f6f7';
    for (let i = 0; i < SPLASH_COUNT; i++) {
      const phase = (t * 1.7 + hash(i, 23)) % 1;
      if (phase > 0.28) continue;
      const x = splashes[i * 2], y = splashes[i * 2 + 1];
      const s = phase < 0.12 ? 1 : 2;
      ctx.globalAlpha = 0.85 - phase * 2;
      ctx.fillRect(x - s - 1, y - s, 1, 1);
      ctx.fillRect(x + s + 1, y - s, 1, 1);
      ctx.fillRect(x, y - s - 1, 1, 1);
      ctx.fillRect(x - 1, y, 3, 1);
    }
    ctx.globalAlpha = 1;
  }

  function domeSheen(ctx, t) {
    // A bright glint slides slowly down one lobe of the wet slate dome
    const k = (t * 0.12) % 1;
    const y = 60 + round(k * 96);
    const x = 740 + round(Math.sin(t * 0.3) * 6) + round(k * 8);
    ctx.globalAlpha = 0.55 * (1 - k * 0.6);
    ctx.fillStyle = '#dfe8ef';
    ctx.fillRect(x, y, 2, 6);
    ctx.fillRect(x - 1, y + 2, 1, 2);
    ctx.globalAlpha = 1;
  }

  function domeDrips(ctx, t) {
    ctx.fillStyle = '#c9d6e0';
    for (let i = 0; i < DRIP_COUNT; i++) {
      const phase = (t * 0.8 + hash(i, 29)) % 1;
      const y = 180 + round(phase * phase * 90);
      ctx.globalAlpha = 0.8 - phase * 0.6;
      ctx.fillRect(drips[i], y, 1, 3);
    }
    ctx.globalAlpha = 1;
  }

  function ridgeHaze(ctx, t) {
    ctx.fillStyle = '#e6e6e4';
    for (let i = 0; i < 5; i++) {
      const x = round(((hash(i, 31) * 1400) + t * (6 + i * 2)) % 1480) - 200;
      const y = 250 + i * 14;
      ctx.globalAlpha = 0.16;
      ctx.fillRect(x, y, 180 + i * 30, 6);
      ctx.fillRect(x + 30, y - 3, 110, 3);
    }
    ctx.globalAlpha = 1;
  }

  world.renderBehindEntities = function (ctx, t) {
    ridgeHaze(ctx, t);
    puddleRings(ctx, t);
    splashTicks(ctx, t);
  };

  world.renderAboveEntities = function (ctx, t, cfg, math, custom) {
    if (custom) return;
    domeSheen(ctx, t);
    domeDrips(ctx, t);
  };
})(window);
