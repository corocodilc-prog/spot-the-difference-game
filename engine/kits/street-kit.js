/* StreetKit is for cached backdrops and sprites. The live loop only blits them. */
(function (global) {
  'use strict';

  const PC = global.PixelCity;
  const hash = PC.MathUtils.hash2D;
  const round = Math.round;

  function painter(ctx, p) {
    const ink = p.outline;
    function rect(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(round(x), round(y), round(w), round(h));
    }

    function frame(x, y, w, h, color, rim = ink) {
      rect(x, y, w, h, rim);
      if (w > 2 && h > 2) rect(x + 1, y + 1, w - 2, h - 2, color);
    }

    // Integer rasterization keeps single-pixel diagonals and roofs crisp at 2x.
    function line(x, y, endX, endY, color, size = 1) {
      const dx = endX - x, dy = endY - y;
      const length = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
      for (let i = 0; i <= length; i++) rect(x + dx * i / length, y + dy * i / length, size, size, color);
    }

    function poly(points, color, edge) {
      const ys = points.map(pt => pt[1]);
      const maxY = Math.ceil(Math.max(...ys));
      const cuts = [];
      for (let y = Math.floor(Math.min(...ys)); y < maxY; y++) {
        cuts.length = 0;
        for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
          const [x0, y0] = points[j], [x1, y1] = points[i];
          if ((y0 > y) !== (y1 > y)) cuts.push(round(x0 + (y - y0) * (x1 - x0) / (y1 - y0)));
        }
        cuts.sort((a, b) => a - b);
        for (let i = 0; i < cuts.length; i += 2) rect(cuts[i], y, cuts[i + 1] - cuts[i], 1, color);
      }
      if (edge) points.forEach(([x, y], i) => line(x, y, ...points[(i + 1) % points.length], edge));
    }

    function oval(x, y, rx, ry, color) {
      for (let dy = -ry; dy <= ry; dy++) {
        const span = Math.floor(rx * Math.sqrt(1 - (dy * dy) / (ry * ry)));
        rect(x - span, y + dy, span * 2 + 1, 1, color);
      }
    }

    function shadow(x, y, rx, ry) {
      ctx.globalAlpha = 0.24;
      oval(x, y, rx, ry, ink);
      ctx.globalAlpha = 1;
    }

    function block(x, y, w, h, face, side, top, depth = 7) {
      const rise = round(depth * 0.55);
      poly([[x + w, y], [x + w + depth, y - rise], [x + w + depth, y + h - rise],
        [x + w, y + h]], side, ink);
      poly([[x, y], [x + depth, y - rise], [x + w + depth, y - rise], [x + w, y]], top, ink);
      frame(x, y, w + 1, h + 1, face);
      rect(x + 1, y + 1, w - 1, 1, top);
      rect(x + 1, y + 2, 1, h - 2, top);
      rect(x + w - 2, y + 2, 2, h - 2, side);
    }

    function arch(cx, base, w, h, fill, trim, recess = ink) {
      const r = Math.floor(w / 2);
      for (let dx = -r; dx <= r; dx++) {
        const dy = Math.floor(Math.sqrt(r * r - dx * dx));
        const y = base - h + r - dy;
        rect(cx + dx, y, 1, base - y, trim);
        if (Math.abs(dx) < r) rect(cx + dx, y + 2, 1, base - y - 2, recess);
        if (Math.abs(dx) < r - 1) rect(cx + dx, y + 4, 1, base - y - 4, fill);
      }
      rect(cx - r - 1, base - h + r, 3, 2, trim);
      rect(cx + r - 1, base - h + r, 3, 2, trim);
    }

    function sign(x, y, text, bg, color = p.light, scale = 1) {
      const w = PC.PixelFont.measureWidth(text, scale, 1) + 8;
      const left = x - Math.floor(w / 2);
      frame(left, y, w, 5 * scale + 6, bg);
      PC.PixelFont.drawText(ctx, text, x, y + 3, { color, scale, align: 'center' });
    }

    function awning(x, y, w, drop, stripe, light = p.light) {
      const n = Math.max(5, 2 * Math.floor(w / 13) + 1);
      line(x, y, x + w, y, ink);
      for (let i = 0; i < n; i++) {
        const a = x + round(i * w / n), b = x + round((i + 1) * w / n);
        const color = i % 2 ? light : stripe;
        poly([[a, y + 1], [b, y + 1], [b - 4, y + drop], [a - 4, y + drop]], color);
        rect(a - 4, y + drop, b - a, 4, ink);
        rect(a - 4, y + drop, b - a - 1, 3, color);
        rect(a - 3, y + drop + 3, b - a - 3, 1, color);
      }
      line(x, y, x - 4, y + drop, ink);
      line(x + w, y, x + w - 4, y + drop, ink);
      rect(x - 4, y + drop - 1, w, 1, p.stucco);
    }

    // Groups of broken highlights keep small foliage readable against masonry.
    function cluster(x, y, radius, colors, seed = 0) {
      const ry = Math.max(3, round(radius * 0.74));
      oval(x, y, radius + 1, ry + 1, colors[0]);
      oval(x, y, radius, ry, colors[1]);
      for (let j = 0; j < 3; j++) {
        for (let i = 0; i < radius * 2; i++) {
          const dx = round((hash(i + seed, j * 5 + 2) - 0.5) * 1.75 * radius);
          const dy = round((hash(i + seed + 8, j + 7) - 0.68) * ry * (1.2 - j * 0.25)
            - j * ry * 0.16 + dx * 0.23);
          const w = 1 + Math.floor(hash(i + seed, j) * (radius / (2 + j)));
          rect(x + dx - (w >> 1), y + dy, w, 1 + (w >> 1), colors[j + 2]);
          if (i % 3 === 0) rect(x + dx - 2, y + dy + 2, 2, 2, colors[j + 1]);
        }
      }
    }

    function tree(x, base, r, colors = p.leaves) {
      shadow(x + 3, base - 2, r, 3);
      const y = base - round(1.85 * r);
      const size = Math.max(3, round(r * 0.28));
      rect(x - (size >> 1), y, size, base - y, ink);
      rect(x - (size >> 1) + 1, y, 1, base - y, p.stone);
      line(x, base - r, x - r, y, ink, 2);
      line(x, base - r, x + r, y - 1, ink, 2);
      cluster(x - round(r * 0.69), y, round(r * 0.73), colors, x);
      cluster(x + round(r * 0.66), y - 2, round(r * 0.8), colors, base);
      cluster(x - 1, y - round(r * 0.65), r, colors, x + 7);
    }

    function cloud(x, y, size, colors, seed) {
      for (let k = 0; k < 3; k++) {
        for (let i = 0; i < 15; i++) {
          const dx = (i - 7) / 7;
          const h = round((1 - dx * dx) * size * (0.12 + hash(seed, i) * 0.26));
          const w = round(size * (0.12 + 0.18 * hash(i, seed)));
          const cx = round(x + dx * size);
          const cy = y - h - k * 3;
          const ry = Math.max(2, round(h * 0.63));
          oval(cx, cy, w, ry, colors[k]);
          rect(cx - w, cy, w * 2, h, colors[k]);
        }
      }
      for (let i = 0; i < 11; i++) {
        rect(x + round((hash(i, seed) * 2 - 1) * size), y + (i % 4) * 2, round(size / 4), 1, colors[1]);
      }
    }

    function paving(top) {
      rect(0, top, 1280, 720 - top, p.paving);
      for (let y = top, row = 0; y < 720; row++) {
        const h = 10 + Math.floor(row * 0.58), w = h * 2;
        for (let x = -w + ((row & 1) ? h : 0); x < 1280; x += w) {
          const k = hash(x, y + 9);
          rect(x, y, w, h, p.grout);
          rect(x + 1, y + 1, w - 1, h - 1, k > 0.67 ? p.tile : p.paving);
          rect(x + 1, y + 1, w - 2, 1, p.tile);
          rect(x + 3, y + 3 + Math.floor(k * 4), Math.floor(k * 7), 1, p.tile);
        }
        y += h;
      }
    }

    function medallion(x, y, radius, colors, rays) {
      for (let i = 0; i < colors.length; i++) {
        const r = radius - i * 4;
        oval(x, y, r, round(r * 0.41), colors[i]);
      }
      const point = (angle, r) => [x + round(Math.cos(angle) * r), y + round(Math.sin(angle) * r * 0.41)];
      for (let i = 0; i < rays; i++) {
        const a = Math.PI * 2 * i / rays;
        const tip = point(a, (radius - 19) * (i % 2 ? 0.64 : 1));
        poly([[x, y], point(a - Math.PI / rays, 21), tip], colors[0]);
        poly([[x, y], point(a + Math.PI / rays, 21), tip], colors[2]);
        rect(...point(a, radius - 6), 4, 2, colors[0]);
      }
      oval(x, y, 11, 5, colors[0]);
      oval(x, y, 8, 3, colors[1]);
    }

    return { ctx, p, ink, rect, frame, line, poly, oval, shadow, block, arch, sign, awning, cluster, tree, cloud, paving, medallion };
  }

  function prop(width, height, footprint, paint) {
    return { width, height, footprint, draw: (ctx, palette) => paint(painter(ctx, palette)) };
  }

  function furniture() {
    return {
      bench: prop(54, 24, [43, 10], ({ ctx, ink }) => {
        ctx.scale(2, 2);
        PC.ArchKit.drawBench(ctx, 1, 0, ink);
      }),
      lamp: prop(28, 56, [10, 6], ({ rect, frame, line, p, shadow, ink }) => {
        shadow(15, 53, 11, 2);
        frame(9, 49, 11, 5, p.shade);
        frame(11, 41, 7, 10, p.shade);
        frame(12, 14, 5, 31, p.shade);
        rect(13, 17, 1, 26, p.stone);
        rect(8, 19, 13, 2, ink);
        for (const x of [6, 22]) {
          line(x, 15, 14, 23, ink, 2);
          frame(x - 4, 5, 9, 11, p.lampGlow);
          rect(x - 2, 6, 2, 7, p.light);
          rect(x - 5, 4, 11, 2, ink);
          rect(x - 2, 2, 5, 2, ink);
          rect(x, 0, 1, 3, ink);
        }
      }),
      planter: prop(44, 33, [35, 12], ({ p, block, cluster, shadow }) => {
        shadow(22, 29, 22, 3);
        block(3, 19, 32, 11, p.stone, p.shade, p.light, 5);
        for (let i = 0; i < 4; i++) cluster(9 + i * 8, 16, 7, p.leaves, i);
        for (let i = 0; i < 4; i++) cluster(9 + i * 8, 10 + i % 2 * 4, 5, p.flowers, i);
      })
    };
  }

  PC.StreetKit = { painter, prop, furniture };
})(window);
