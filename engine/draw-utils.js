/* ==========================================================================
   PixelCity Engine — draw-utils.js (City-Agnostic)
   Reusable 16-Bit Pixel-Art Geometric Drawing Primitives for All World Packs
   ========================================================================== */
(function (global) {
  'use strict';

  const PixelCity = global.PixelCity;

  const DrawUtils = {
    // Integer, anti-alias-free line primitive. Coordinates are rounded once at
    // the boundary and every covered pixel is emitted exactly once.
    plotLine1px(ctx, x0, y0, x1, y1, col) {
      if (!ctx) return;
      let ix0 = Math.round(x0);
      let iy0 = Math.round(y0);
      const ix1 = Math.round(x1);
      const iy1 = Math.round(y1);
      if (col) ctx.fillStyle = col;
      const dx = Math.abs(ix1 - ix0);
      const dy = Math.abs(iy1 - iy0);
      const sx = ix0 < ix1 ? 1 : -1;
      const sy = iy0 < iy1 ? 1 : -1;
      let err = dx - dy;
      while (true) {
        ctx.fillRect(ix0, iy0, 1, 1);
        if (ix0 === ix1 && iy0 === iy1) break;
        const e2 = err * 2;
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

    // Half-open scanline fill. The top-left rule makes shared polygon edges
    // deterministic and prevents a one-pixel seam between adjacent regions.
    fillPolyTopLeft(ctx, pts, col) {
      if (!ctx || !pts || pts.length < 3) return;
      if (col) ctx.fillStyle = col;
      let minY = Infinity;
      let maxY = -Infinity;
      for (let i = 0; i < pts.length; i++) {
        const y = pts[i][1];
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
      minY = Math.floor(minY);
      maxY = Math.ceil(maxY);
      const intersections = [];
      for (let y = minY; y < maxY; y++) {
        let count = 0;
        const scanY = y + 0.5;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const x0 = pts[j][0];
          const y0 = pts[j][1];
          const x1 = pts[i][0];
          const y1 = pts[i][1];
          const upward = y0 <= scanY && scanY < y1;
          const downward = y1 <= scanY && scanY < y0;
          if (!upward && !downward) continue;
          intersections[count++] = x0 + ((scanY - y0) * (x1 - x0)) / (y1 - y0);
        }
        for (let i = 1; i < count; i++) {
          const value = intersections[i];
          let j = i - 1;
          while (j >= 0 && intersections[j] > value) {
            intersections[j + 1] = intersections[j];
            j--;
          }
          intersections[j + 1] = value;
        }
        for (let i = 0; i + 1 < count; i += 2) {
          const left = Math.ceil(intersections[i] - 0.5);
          const right = Math.ceil(intersections[i + 1] - 0.5);
          if (right > left) ctx.fillRect(left, y, right - left, 1);
        }
      }
    },

    fillPoly(ctx, pts) {
      if (!pts || pts.length < 3) return;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
      ctx.fill();
    },

    drawStrokePath(ctx, pts, width, col) {
      if (!pts || pts.length < 2) return;
      ctx.strokeStyle = col;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
    },

    drawLineThick(ctx, x1, y1, x2, y2, w, col) {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    },

    fillPixelDisc(ctx, cx, cy, r) {
      if (r <= 1) {
        ctx.fillRect(cx, cy, 2, 2);
        return;
      }
      const rSq = r * r;
      for (let dy = -r; dy <= r; dy += 2) {
        const span = Math.floor(Math.sqrt(Math.max(0, rSq - dy * dy)));
        if (span > 0) ctx.fillRect(cx - span, cy + dy, span * 2, 2);
      }
    },

    fillPixelEllipse(ctx, cx, cy, rx, ry) {
      if (rx <= 1 || ry <= 1) return;
      for (let dy = -ry; dy <= ry; dy += 2) {
        const ratio = dy / ry;
        const span = Math.floor(rx * Math.sqrt(Math.max(0, 1 - ratio * ratio)));
        if (span > 0) {
          ctx.fillRect(cx - span, cy + dy, span * 2, 2);
        }
      }
    },

    fillPixelDisc1px(ctx, cx, cy, r) {
      if (r <= 0) return;
      if (r < 1) {
        ctx.fillRect(Math.round(cx), Math.round(cy), 1, 1);
        return;
      }
      const rSq = r * r;
      const ir = Math.floor(r);
      for (let dy = -ir; dy <= ir; dy++) {
        const span = Math.floor(Math.sqrt(Math.max(0, rSq - dy * dy)));
        if (span > 0) ctx.fillRect(cx - span, cy + dy, span * 2, 1);
      }
    },

    drawDitherSeam(ctx, x0, y0, w, h, col, densityThreshold) {
      if (w <= 0 || h <= 0) return;
      const thresh = typeof densityThreshold === 'number' ? densityThreshold : 0.62;
      const xEnd = x0 + w;
      const yEnd = y0 + h;
      ctx.fillStyle = col;
      for (let y = y0; y < yEnd; y += 2) {
        const density = (y - y0) / h;
        for (let x = x0; x < xEnd; x += 4) {
          if ((((x >> 2) + (y >> 1)) & 1) === 0 || density > thresh) {
            ctx.fillRect(x, y, 2, 2);
          }
        }
      }
    },

    clipPoly(ctx, pts, drawFn) {
      if (!pts || pts.length < 3 || typeof drawFn !== 'function') return;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
      ctx.clip();
      drawFn(ctx);
      ctx.restore();
    },

    drawDashedPath(ctx, pts, col, width, dashLen, gapLen) {
      if (!pts || pts.length < 2) return;
      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = width || 1;
      ctx.setLineDash([dashLen || 6, gapLen || 6]);
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    },

    drawMountainRidge(ctx, x0, x1, baseY, amp, col, freq, bottomY) {
      const floorY = typeof bottomY === 'number' ? bottomY : 245;
      ctx.fillStyle = col;
      for (let x = x0; x < x1; x += 2) {
        const y = Math.floor(
          baseY - Math.sin(x * freq) * amp -
          Math.cos(x * freq * 1.8) * (amp * 0.45) -
          Math.sin(x * freq * 3.1) * (amp * 0.18)
        );
        ctx.fillRect(x, y, 2, floorY - y);
      }
    }
  };

  PixelCity.DrawUtils = DrawUtils;
})(window);
