/* ==========================================================================
   PixelCity Engine — kits/particle-kit.js (Optional, Opt-In via manifest.js)
   TypedArray-Backed Zero-GC Burst Particle Pool (Gravity, Drag & Alpha Fade)
   ========================================================================== */
(function (global) {
  'use strict';

  const PixelCity = global.PixelCity = global.PixelCity || {};

  const _pools = [];

  function createPool(maxCount) {
    const cap = Math.max(1, maxCount | 0);
    const px = new Float32Array(cap);
    const py = new Float32Array(cap);
    const vx = new Float32Array(cap);
    const vy = new Float32Array(cap);
    const grav = new Float32Array(cap);
    const drag = new Float32Array(cap);
    const life = new Float32Array(cap);
    const maxLife = new Float32Array(cap);
    const size = new Uint8Array(cap);
    const colorIdx = new Uint16Array(cap);
    const active = new Uint8Array(cap);

    const palette = ['#ffffff'];
    const colorMap = Object.create(null);
    colorMap['#ffffff'] = 0;

    let cursor = 0;
    let activeCount = 0;

    function internColor(hex) {
      if (!hex || typeof hex !== 'string') return 0;
      const existing = colorMap[hex];
      if (existing !== undefined) return existing;
      const idx = palette.length;
      if (idx >= 65535) return 0;
      palette.push(hex);
      colorMap[hex] = idx;
      return idx;
    }

    const pool = {
      capacity: cap,

      spawnBurst(opts) {
        if (!opts) return 0;
        const count = opts.count === undefined ? 1 : (opts.count | 0);
        if (count <= 0) return 0;

        const baseX = typeof opts.x === 'number' ? opts.x : 0;
        const baseY = typeof opts.y === 'number' ? opts.y : 0;
        const spreadX = typeof opts.spreadX === 'number' ? opts.spreadX : 0;
        const spreadY = typeof opts.spreadY === 'number' ? opts.spreadY : 0;
        const speedMin = typeof opts.speedMin === 'number' ? opts.speedMin : 20;
        const speedMax = typeof opts.speedMax === 'number' ? opts.speedMax : speedMin;
        const angleMin = typeof opts.angleMin === 'number' ? opts.angleMin : 0;
        const angleMax = typeof opts.angleMax === 'number' ? opts.angleMax : Math.PI * 2;
        const vxBias = typeof opts.vxBias === 'number' ? opts.vxBias : 0;
        const vyBias = typeof opts.vyBias === 'number' ? opts.vyBias : 0;
        const gravity = typeof opts.gravity === 'number' ? opts.gravity : 0;
        const pDrag = typeof opts.drag === 'number' ? opts.drag : 0;
        const lifeMin = typeof opts.lifeMin === 'number' ? opts.lifeMin : 0.4;
        const lifeMax = typeof opts.lifeMax === 'number' ? opts.lifeMax : lifeMin;
        const sizeMin = Math.max(1, typeof opts.sizeMin === 'number' ? (opts.sizeMin | 0) : 2);
        const sizeMax = Math.max(sizeMin, typeof opts.sizeMax === 'number' ? (opts.sizeMax | 0) : sizeMin);
        const rng = typeof opts.rng === 'function' ? opts.rng : Math.random;

        const colors = Array.isArray(opts.colors) && opts.colors.length > 0 ? opts.colors : null;
        const singleColorIdx = colors ? 0 : internColor(opts.color || '#ffffff');

        for (let i = 0; i < count; i++) {
          const idx = cursor;
          cursor += 1;
          if (cursor >= cap) cursor = 0;
          if (active[idx] === 0) {
            active[idx] = 1;
            activeCount += 1;
          }

          const angle = angleMin + (angleMax - angleMin) * rng();
          const speed = speedMin + (speedMax - speedMin) * rng();
          const lifeDur = Math.max(0.01, lifeMin + (lifeMax - lifeMin) * rng());

          px[idx] = baseX + (spreadX > 0 ? (rng() - 0.5) * spreadX : 0);
          py[idx] = baseY + (spreadY > 0 ? (rng() - 0.5) * spreadY : 0);
          vx[idx] = Math.cos(angle) * speed + vxBias;
          vy[idx] = Math.sin(angle) * speed + vyBias;
          grav[idx] = gravity;
          drag[idx] = pDrag;
          life[idx] = lifeDur;
          maxLife[idx] = lifeDur;
          size[idx] = sizeMin === sizeMax
            ? sizeMin
            : sizeMin + Math.floor(rng() * (sizeMax - sizeMin + 1));
          colorIdx[idx] = colors
            ? internColor(colors[Math.floor(rng() * colors.length)])
            : singleColorIdx;
        }
        return count;
      },

      step(dt) {
        if (!(dt > 0) || activeCount === 0) return;
        for (let i = 0; i < cap; i++) {
          if (active[i] === 0) continue;
          const nextLife = life[i] - dt;
          if (nextLife <= 0) {
            active[i] = 0;
            activeCount -= 1;
            continue;
          }
          life[i] = nextLife;
          const d = 1 - drag[i] * dt;
          const damp = d > 0 ? d : 0;
          const nvx = vx[i] * damp;
          const nvy = vy[i] * damp + grav[i] * dt;
          vx[i] = nvx;
          vy[i] = nvy;
          px[i] += nvx * dt;
          py[i] += nvy * dt;
        }
      },

      render(ctx, camX, camY) {
        if (!ctx || activeCount === 0) return;
        const ox = camX || 0;
        const oy = camY || 0;
        for (let i = 0; i < cap; i++) {
          if (active[i] === 0) continue;
          const a = life[i] / maxLife[i];
          ctx.globalAlpha = a < 0 ? 0 : (a > 1 ? 1 : a);
          ctx.fillStyle = palette[colorIdx[i]];
          const s = size[i];
          ctx.fillRect(Math.round(px[i] - ox), Math.round(py[i] - oy), s, s);
        }
        ctx.globalAlpha = 1;
      },

      clear() {
        active.fill(0);
        cursor = 0;
        activeCount = 0;
      },

      getActiveCount() {
        return activeCount;
      }
    };

    _pools.push(pool);
    return pool;
  }

  function clearAll() {
    for (let i = 0; i < _pools.length; i++) {
      _pools[i].clear();
    }
  }

  function disposePool(pool) {
    if (!pool) return;
    pool.clear();
    const idx = _pools.indexOf(pool);
    if (idx !== -1) _pools.splice(idx, 1);
  }

  PixelCity.ParticleKit = {
    createPool: createPool,
    clearAll: clearAll,
    disposePool: disposePool
  };
})(window);
