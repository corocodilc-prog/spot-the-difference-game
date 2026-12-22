/* ==========================================================================
   PixelCity Engine — kits/actor-kit.js (Optional, Opt-In via manifest.js)
   Integer Pixel Rasterizer, Reusable 4-Neighbor Outline Surface &
   Y-Sort Compatible Articulated Entity Factory (Strict Zero-GC per frame)
   ========================================================================== */
(function (global) {
  'use strict';

  const PixelCity = global.PixelCity = global.PixelCity || {};

  const DEFAULT_OUTLINE_R = 22;
  const DEFAULT_OUTLINE_G = 17;
  const DEFAULT_OUTLINE_B = 14;

  // Anti-aliasing-free integer pixel rasterizer helpers (Zero-GC)
  const PixelRaster = {
    fillDisc(ctx, cx, cy, r, color) {
      const ix = Math.round(cx);
      const iy = Math.round(cy);
      const ir = Math.round(r);
      if (color) ctx.fillStyle = color;
      if (ir <= 0) {
        ctx.fillRect(ix, iy, 1, 1);
        return;
      }
      const rSq = ir * ir;
      for (let dy = -ir; dy <= ir; dy++) {
        const span = Math.floor(Math.sqrt(rSq - dy * dy));
        ctx.fillRect(ix - span, iy + dy, span * 2 + 1, 1);
      }
    },

    fillEllipse(ctx, cx, cy, rx, ry, color) {
      const ix = Math.round(cx);
      const iy = Math.round(cy);
      const irx = Math.round(rx);
      const iry = Math.round(ry);
      if (color) ctx.fillStyle = color;
      if (irx <= 0 || iry <= 0) {
        ctx.fillRect(ix, iy, Math.max(1, irx), Math.max(1, iry));
        return;
      }
      const invRySq = 1 / (iry * iry);
      for (let dy = -iry; dy <= iry; dy++) {
        const k = 1 - dy * dy * invRySq;
        const span = k > 0 ? Math.floor(irx * Math.sqrt(k)) : 0;
        ctx.fillRect(ix - span, iy + dy, span * 2 + 1, 1);
      }
    },

    drawLine1px(ctx, x0, y0, x1, y1, color) {
      let ix0 = Math.round(x0);
      let iy0 = Math.round(y0);
      const ix1 = Math.round(x1);
      const iy1 = Math.round(y1);
      if (color) ctx.fillStyle = color;

      const dx = Math.abs(ix1 - ix0);
      const dy = Math.abs(iy1 - iy0);
      const sx = ix0 < ix1 ? 1 : -1;
      const sy = iy0 < iy1 ? 1 : -1;
      let err = dx - dy;

      while (true) {
        ctx.fillRect(ix0, iy0, 1, 1);
        if (ix0 === ix1 && iy0 === iy1) break;
        const e2 = err << 1;
        if (e2 > -dy) {
          err -= dy;
          ix0 += sx;
        }
        if (e2 < dx) {
          err += dx;
          iy0 += sy;
        }
      }
    },

    drawTaperedCapsule(ctx, x0, y0, x1, y1, r0, r1, color) {
      if (color) ctx.fillStyle = color;
      const dx = x1 - x0;
      const dy = y1 - y0;
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy)));
      const inv = 1 / steps;
      for (let i = 0; i <= steps; i++) {
        const t = i * inv;
        this.fillDisc(ctx, x0 + dx * t, y0 + dy * t, r0 + (r1 - r0) * t);
      }
    }
  };

  function createOutlineSurface(w, h) {
    const width = Math.max(1, w | 0);
    const height = Math.max(1, h | 0);
    const canvas = (global.document || document).createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    // Pre-allocated occupancy mask reused on every commit() (Zero-GC)
    const mask = new Uint8Array(width * height);
    let disposed = false;

    return {
      canvas: canvas,
      ctx: ctx,
      width: width,
      height: height,

      begin() {
        if (disposed || canvas.width === 0 || canvas.height === 0) return false;
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = 1;
        ctx.clearRect(0, 0, width, height);
        return true;
      },

      commit(targetCtx, x, y, outlineRgb, outlineAlpha) {
        if (disposed || !targetCtx || canvas.width === 0 || canvas.height === 0) return false;
        const img = ctx.getImageData(0, 0, width, height);
        const data = img.data;
        const total = width * height;

        for (let i = 0; i < total; i++) {
          mask[i] = data[(i << 2) + 3] > 0 ? 1 : 0;
        }

        const r = outlineRgb ? outlineRgb[0] : DEFAULT_OUTLINE_R;
        const g = outlineRgb ? outlineRgb[1] : DEFAULT_OUTLINE_G;
        const b = outlineRgb ? outlineRgb[2] : DEFAULT_OUTLINE_B;
        const a = outlineAlpha === undefined ? 255 : (outlineAlpha | 0);

        for (let py = 0; py < height; py++) {
          const rowOff = py * width;
          const hasUp = py > 0;
          const hasDown = py < height - 1;
          for (let px = 0; px < width; px++) {
            const idx = rowOff + px;
            if (mask[idx] !== 0) continue;

            const hit =
              (px > 0 && mask[idx - 1] === 1) ||
              (px < width - 1 && mask[idx + 1] === 1) ||
              (hasUp && mask[idx - width] === 1) ||
              (hasDown && mask[idx + width] === 1);

            if (hit) {
              const p = idx << 2;
              data[p] = r;
              data[p + 1] = g;
              data[p + 2] = b;
              data[p + 3] = a;
            }
          }
        }

        ctx.putImageData(img, 0, 0);
        targetCtx.drawImage(canvas, Math.round(x), Math.round(y));
        return true;
      },

      dispose() {
        disposed = true;
        canvas.width = 0;
        canvas.height = 0;
      }
    };
  }

  function createArticulatedEntity(opts) {
    const cfg = opts || {};
    const yBaseOffset = typeof cfg.yBaseOffset === 'number' ? cfg.yBaseOffset : 0;
    const offsetX = typeof cfg.offsetX === 'number' ? cfg.offsetX : 0;
    const offsetY = typeof cfg.offsetY === 'number' ? cfg.offsetY : 0;
    const outlineRgb = cfg.outlineRgb || null;
    const outlineAlpha = cfg.outlineAlpha;
    const ownsSurface = !cfg.surface && cfg.surfaceWidth > 0 && cfg.surfaceHeight > 0;
    const surface = cfg.surface || (ownsSurface ? createOutlineSurface(cfg.surfaceWidth, cfg.surfaceHeight) : null);

    const updateFn = typeof cfg.update === 'function' ? cfg.update : null;
    const renderShadowFn = typeof cfg.renderShadow === 'function' ? cfg.renderShadow : null;
    const renderOnSurfaceFn = typeof cfg.renderOnSurface === 'function' ? cfg.renderOnSurface : null;
    const renderFn = typeof cfg.render === 'function' ? cfg.render : null;
    const disposeFn = typeof cfg.dispose === 'function' ? cfg.dispose : null;
    const manualYBase = !!cfg.manualYBase;

    const entity = {
      id: cfg.id || 'actor',
      x: typeof cfg.x === 'number' ? cfg.x : 0,
      y: typeof cfg.y === 'number' ? cfg.y : 0,
      z: typeof cfg.z === 'number' ? cfg.z : 0,
      yBase: (typeof cfg.y === 'number' ? cfg.y : 0) + yBaseOffset,
      state: cfg.state || null,
      surface: surface,

      update(dt, elapsed) {
        if (updateFn) updateFn(this, dt, elapsed);
        if (!manualYBase) {
          this.yBase = this.y + yBaseOffset;
        }
      },

      render(ctx) {
        if (renderShadowFn) {
          renderShadowFn(ctx, this, PixelRaster);
        }
        if (this.surface && renderOnSurfaceFn) {
          if (this.surface.begin()) {
            renderOnSurfaceFn(this.surface.ctx, this, PixelRaster);
            const drawX = Math.round(this.x + offsetX);
            const drawY = Math.round(this.y - (this.z || 0) + offsetY);
            this.surface.commit(ctx, drawX, drawY, outlineRgb, outlineAlpha);
          }
        } else if (renderFn) {
          renderFn(ctx, this, PixelRaster);
        }
      },

      dispose() {
        if (ownsSurface && this.surface && typeof this.surface.dispose === 'function') {
          this.surface.dispose();
        }
        if (disposeFn) disposeFn(this);
      }
    };

    return entity;
  }

  PixelCity.ActorKit = {
    PixelRaster: PixelRaster,
    createOutlineSurface: createOutlineSurface,
    createArticulatedEntity: createArticulatedEntity
  };
})(window);
