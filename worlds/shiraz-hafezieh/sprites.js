/* Hafezieh Y-sorted props: the octagonal Godard pavilion with its slate-blue
   dervish-hat dome, potted topiary, flower pots, orange trees and a garden lamp. */
(function (global) {
  'use strict';

  const PC = global.PixelCity;
  const { prop } = PC.StreetKit;
  const hash = PC.MathUtils.hash2D;
  const round = Math.round;

  // Stone and dome ramps shared by the pavilion routines
  const STONE = ['#4d4638', '#8c7f66', '#b8a988', '#d6c9aa', '#e9dfc6', '#f7f1e2'];
  const SLATE = ['#11161d', '#1b232d', '#26313d', '#33404f', '#46566a', '#64778c', '#93a5b8', '#cbd6e0'];

  // Pavilion geometry in sprite space (sprite is 360 x 462, foot anchor at 180, 462)
  const PW = 360, PH = 462, CX = 180;
  const RING_R = 146;         // column ring radius
  const ROT = 0.24;           // octagon rotation so back columns peek between front ones
  const FRIEZE_TOP = 160, FRIEZE_BOT = 196;
  const INNER_BOT = 218;      // bottom of the inner tile band seen through the columns
  const PLINTH_Y = 418, PLINTH_RY = 12;
  const DOME_TOP = 26, DOME_BOT = 156, DOME_W = 164;

  function domeHalfWidth(y) {
    const t = Math.max(0, Math.min(1, (y - DOME_TOP) / (DOME_BOT - DOME_TOP)));
    const swell = Math.pow(Math.sin(t * Math.PI / 2), 0.42);
    const tuck = t > 0.86 ? (t - 0.86) * 0.18 : 0;
    return DOME_W * (swell - tuck);
  }

  function capital(g, x, top, w, lit) {
    const { rect, frame } = g;
    const c0 = lit ? STONE[5] : STONE[3];
    const c1 = lit ? STONE[4] : STONE[2];
    const c2 = lit ? STONE[2] : STONE[1];
    // Abacus slab
    frame(x - (w >> 1) - 2, top, w + 4, 5, c0);
    // Three tiers of muqarnas cells narrowing downward
    const tiers = [w, w - 4, w - 8];
    let y = top + 5;
    for (let i = 0; i < tiers.length; i++) {
      const tw = tiers[i];
      const left = x - (tw >> 1);
      frame(left, y, tw, 9, c1);
      for (let cx = left + 2; cx < left + tw - 2; cx += 4) {
        rect(cx, y + 2, 2, 4, c2);
        rect(cx, y + 6, 2, 1, STONE[0]);
        rect(cx + 2, y + 1, 1, 6, c0);
      }
      y += 8;
    }
    // Necking ring
    frame(x - (tiers[2] >> 1) + 1, y, tiers[2] - 2, 4, c0);
    return y + 4;
  }

  function column(g, x, top, base, w, lit) {
    const { rect, frame } = g;
    const shaftTop = capital(g, x, top, w + 10, lit);
    const left = x - (w >> 1);
    // Shaft with lit flank, mid tone and shaded flank
    frame(left, shaftTop, w, base - shaftTop - 8, lit ? STONE[4] : STONE[2]);
    rect(left + 1, shaftTop, 2, base - shaftTop - 9, lit ? STONE[5] : STONE[3]);
    rect(left + w - 4, shaftTop, 3, base - shaftTop - 9, lit ? STONE[2] : STONE[1]);
    rect(left + 3, shaftTop, 1, base - shaftTop - 9, lit ? STONE[3] : STONE[2]);
    // Carved collar band under the capital and a slim mid ring
    frame(left - 1, shaftTop + 6, w + 2, 5, lit ? STONE[4] : STONE[2]);
    rect(left + 1, shaftTop + 8, w - 2, 1, STONE[1]);
    const mid = shaftTop + round((base - shaftTop) * 0.62);
    rect(left, mid, w, 1, lit ? STONE[2] : STONE[1]);
    // Wet sheen streak down the lit side
    if (lit) {
      for (let y = shaftTop + 14; y < base - 14; y += 9) rect(left + 2, y, 1, 4, '#fffaf0');
    }
    // Moulded base: torus plus square plinth block
    frame(left - 2, base - 9, w + 4, 4, lit ? STONE[4] : STONE[2]);
    frame(left - 4, base - 6, w + 8, 7, lit ? STONE[3] : STONE[1]);
    rect(left - 3, base - 5, w + 6, 1, lit ? STONE[5] : STONE[3]);
  }

  function plinth(g) {
    const { oval } = g;
    // Five circular steps rising toward the tomb
    for (let i = 0; i < 5; i++) {
      const rx = 176 - i * 7;
      const ry = 17 - i;
      const cy = 440 - i * 5;
      oval(CX, cy + 3, rx + 1, ry + 1, '#3d3a34');
      oval(CX, cy + 2, rx, ry, i % 2 ? '#857c6c' : '#7c7363');
      oval(CX, cy, rx, ry, i % 2 ? '#c9bfab' : '#bdb39f');
      oval(CX, cy - 1, rx - 3, ry - 1, i % 2 ? '#d3c9b6' : '#c6bcaa');
    }
    // Wet reflections on the top tread
    for (let i = 0; i < 26; i++) {
      const x = CX - 130 + round(hash(i, 5) * 260);
      g.rect(x, PLINTH_Y - 4 + round(hash(i, 9) * 8), 4 + round(hash(i, 3) * 10), 1, '#e9e6de');
    }
  }

  function tomb(g) {
    const { rect, frame, poly } = g;
    // Raised alabaster cenotaph on a low base
    frame(CX - 40, 400, 80, 12, '#a7a398');
    poly([[CX - 36, 386], [CX + 36, 386], [CX + 42, 392], [CX - 30, 392]], '#f3f1ec', g.ink);
    frame(CX - 34, 391, 72, 11, '#dedbd3');
    rect(CX - 32, 393, 68, 1, '#ffffff');
    for (let x = CX - 30; x < CX + 34; x += 5) rect(x, 396, 3, 1, '#9b978d');
    rect(CX - 30, 399, 64, 1, '#b6b2a8');
    rect(CX - 40, 411, 80, 1, '#6d695f');
  }

  function innerBand(g, xl, xr) {
    const { rect } = g;
    // Blue-and-turquoise tile verses on the inner face of the octagon
    rect(xl, FRIEZE_BOT - 2, xr - xl, INNER_BOT - FRIEZE_BOT + 4, '#1e3c4a');
    rect(xl, FRIEZE_BOT + 2, xr - xl, 12, '#24566a');
    for (let x = xl + 3; x < xr - 6; x += 7) {
      rect(x, FRIEZE_BOT + 5, 4, 1, '#e8eef0');
      rect(x + 1, FRIEZE_BOT + 7, 1, 3, '#e8eef0');
      rect(x + 3, FRIEZE_BOT + 9, 3, 1, '#7fd0d8');
    }
    rect(xl, FRIEZE_BOT + 15, xr - xl, 2, '#c9a24c');
    rect(xl, INNER_BOT - 3, xr - xl, 3, '#122630');
  }

  function frieze(g, verts) {
    const { rect, poly, line, ink } = g;
    // Faces between adjacent front vertices (visible when the face normal points at us)
    for (let k = 0; k < 8; k++) {
      const a = verts[k], b = verts[(k + 1) % 8];
      const mid = ROT + (k + 0.5) * Math.PI / 4;
      const facing = Math.sin(mid);
      if (facing <= 0.05) continue;
      const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x);
      const lean = Math.cos(mid);
      const face = lean < -0.35 ? STONE[5] : (lean > 0.35 ? STONE[2] : STONE[4]);
      const deep = lean > 0.35 ? STONE[1] : STONE[2];
      const y0 = FRIEZE_TOP, y1 = FRIEZE_BOT;
      poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], face, ink);
      // Cornice lip, carved strap band, and lower moulding
      rect(x0 + 1, y0 + 1, x1 - x0 - 1, 3, lean > 0.35 ? STONE[3] : STONE[5]);
      rect(x0 + 1, y0 + 4, x1 - x0 - 1, 1, deep);
      for (let x = x0 + 3; x < x1 - 4; x += 8) {
        rect(x, y0 + 9, 5, 5, deep);
        rect(x + 1, y0 + 10, 3, 3, face);
        rect(x + 2, y0 + 11, 1, 1, STONE[0]);
        rect(x + 5, y0 + 15, 3, 2, deep);
      }
      rect(x0 + 1, y0 + 20, x1 - x0 - 1, 1, deep);
      for (let x = x0 + 2; x < x1 - 2; x += 3) rect(x, y0 + 23, 2, 4, deep);
      rect(x0 + 1, y1 - 6, x1 - x0 - 1, 2, lean > 0.35 ? STONE[3] : STONE[5]);
      rect(x0 + 1, y1 - 3, x1 - x0 - 1, 2, deep);
      line(x0, y0, x0, y1, ink);
    }
  }

  function dome(g) {
    const { rect } = g;
    const lobes = 8;
    const step = Math.PI * 2 / lobes;
    for (let y = DOME_TOP; y <= DOME_BOT + 8; y++) {
      const hw = domeHalfWidth(Math.min(y, DOME_BOT));
      if (hw < 1) continue;
      const t = (Math.min(y, DOME_BOT) - DOME_TOP) / (DOME_BOT - DOME_TOP);
      const span = Math.floor(hw);
      for (let dx = -span; dx <= span; dx++) {
        const u = Math.max(-1, Math.min(1, dx / hw));
        const phi = Math.asin(u);
        // Lobe index and the position inside the lobe (-0.5..0.5)
        const a = phi + 0.17;
        const lobe = Math.floor(a / step + 0.5);
        const inLobe = a / step - lobe;
        // Scalloped skirt: lobe centres hang lower than the ribs
        const skirt = DOME_BOT + round(7 * Math.cos(inLobe * Math.PI));
        if (y > skirt) continue;
        if (y === skirt || Math.abs(dx) === span) { rect(CX + dx, y, 1, 1, SLATE[0]); continue; }
        // Bulging lobe normal lit from the upper left and the bright overcast sky
        const nx = Math.sin(phi + inLobe * 0.9);
        const up = (1 - t) * 0.95;
        let b = 0.42 - nx * 0.34 + up * 0.55 - Math.abs(inLobe) * 0.25;
        if (y > skirt - 3) b -= 0.25;
        // Ribs between lobes
        if (Math.abs(inLobe) > 0.47) { rect(CX + dx, y, 1, 1, SLATE[0]); continue; }
        if (inLobe < -0.4) b += 0.28;
        // Rain sheen streaks running down each lobe
        const streak = hash(lobe * 31 + round(inLobe * 10), 7);
        if (streak > 0.5 && ((y * 7 + lobe * 13) % 23) < 6 && Math.abs(inLobe + 0.18 - streak * 0.1) < 0.05) b += 0.3;
        const idx = Math.max(0, Math.min(SLATE.length - 1, round(b * 6)));
        rect(CX + dx, y, 1, 1, SLATE[idx]);
      }
    }
    // Small cap and finial
    g.oval(CX, DOME_TOP + 1, 9, 4, SLATE[2]);
    g.oval(CX - 2, DOME_TOP, 5, 2, SLATE[5]);
    g.frame(CX - 3, DOME_TOP - 14, 7, 12, SLATE[3], SLATE[0]);
    g.rect(CX - 1, DOME_TOP - 13, 2, 9, SLATE[6]);
    g.oval(CX, DOME_TOP - 16, 3, 3, SLATE[0]);
    g.oval(CX, DOME_TOP - 16, 2, 2, SLATE[5]);
    g.rect(CX, DOME_TOP - 24, 1, 7, SLATE[0]);
  }

  const pavilion = prop(PW, PH, [292, 6], g => {
    const { rect, ink } = g;
    const verts = [];
    for (let k = 0; k < 8; k++) {
      const a = ROT + k * Math.PI / 4;
      verts.push({ x: CX + round(Math.cos(a) * RING_R), depth: Math.sin(a) });
    }
    plinth(g);
    innerBand(g, CX - RING_R - 4, CX + RING_R + 4);
    // Back columns stand on the far side of the plinth in cooler shade
    for (const v of verts) {
      if (v.depth >= 0) continue;
      const base = PLINTH_Y - round(-v.depth * 8);
      column(g, v.x, INNER_BOT - 2, base, 10, false);
    }
    tomb(g);
    // Front columns, sorted far to near so the nearest overlaps last
    const front = verts.filter(v => v.depth >= 0).sort((a, b) => a.depth - b.depth);
    for (const v of front) {
      const base = PLINTH_Y + round(v.depth * PLINTH_RY);
      column(g, v.x, FRIEZE_BOT - 1, base, 14, true);
    }
    frieze(g, verts);
    // Cornice ledge under the dome skirt
    rect(CX - DOME_W - 2, FRIEZE_TOP - 4, DOME_W * 2 + 4, 5, ink);
    rect(CX - DOME_W - 1, FRIEZE_TOP - 3, DOME_W * 2 + 2, 2, STONE[5]);
    rect(CX - DOME_W - 1, FRIEZE_TOP - 1, DOME_W * 2 + 2, 1, STONE[2]);
    dome(g);
  });

  // Rounded yellow-green topiary in a large terracotta pot
  function potted(w, h, potW, potH, r) {
    return prop(w, h, [potW - 8, 10], g => {
      const { rect, poly, oval, shadow, cluster, ink } = g;
      const cx = w >> 1;
      shadow(cx + 2, h - 3, potW * 0.6, 3);
      const top = h - potH;
      poly([[cx - (potW >> 1), top], [cx + (potW >> 1), top], [cx + (potW >> 1) - 5, h - 2], [cx - (potW >> 1) + 5, h - 2]], '#b0603c', ink);
      rect(cx - (potW >> 1) + 2, top + 2, 4, potH - 6, '#d68a5c');
      rect(cx + (potW >> 1) - 9, top + 2, 4, potH - 6, '#8a4529');
      g.frame(cx - (potW >> 1) - 2, top - 4, potW + 4, 6, '#c9744a');
      rect(cx - (potW >> 1), top - 3, potW, 1, '#eaa478');
      // Bushy rounded shrub built from layered clusters
      const leaves = ['#2f4d1c', '#5f8a2a', '#88b034', '#b6cf48', '#dde67a'];
      const sy = top - r;
      oval(cx, sy + 2, r + 2, r + 1, '#2a4418');
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * Math.PI * 2;
        cluster(cx + round(Math.cos(a) * r * 0.5), sy + round(Math.sin(a) * r * 0.45), round(r * 0.55), leaves, i * 13 + w);
      }
      cluster(cx, sy - round(r * 0.35), round(r * 0.6), leaves, w + 3);
      cluster(cx - 2, sy - round(r * 0.75), round(r * 0.4), leaves, w + 9);
      // Rain-wet highlights on the pot
      rect(cx - (potW >> 1) + 3, top + 4, 1, potH - 10, '#f2c2a0');
    });
  }

  const shrubPot = potted(76, 104, 34, 30, 30);
  const shrubPotS = potted(56, 78, 26, 22, 22);

  const flowerPot = prop(24, 32, [14, 6], g => {
    const { rect, poly, cluster, shadow, ink } = g;
    shadow(12, 30, 9, 2);
    poly([[4, 18], [20, 18], [18, 31], [6, 31]], '#bf7a4c', ink);
    rect(6, 20, 2, 9, '#e3a678');
    rect(3, 16, 18, 3, '#d08c5c');
    cluster(12, 13, 8, ['#203a22', '#2f5a2c', '#4c7d36', '#7aa847', '#a9cc5a'], 3);
    for (let i = 0; i < 5; i++) {
      rect(5 + round(hash(i, 2) * 13), 6 + round(hash(i, 6) * 8), 2, 2, i % 2 ? '#f6f0f2' : '#e86a8a');
    }
  });

  const orangeTree = prop(118, 160, [18, 8], g => {
    const { rect, line, cluster, shadow, ink } = g;
    shadow(60, 156, 40, 4);
    rect(55, 90, 9, 68, ink);
    rect(56, 92, 3, 64, '#6e5a46');
    rect(59, 92, 4, 64, '#4a3a2e');
    line(59, 112, 34, 82, ink, 3);
    line(60, 106, 88, 78, ink, 3);
    const leaves = ['#1f3a1c', '#2e5a26', '#4b8030', '#7eac3c', '#b4d055'];
    const blobs = [[32, 70, 26], [86, 66, 28], [58, 46, 32], [44, 92, 20], [80, 94, 20], [60, 76, 26]];
    for (let i = 0; i < blobs.length; i++) cluster(blobs[i][0], blobs[i][1], blobs[i][2], leaves, i * 17);
    // Bitter oranges and a few white blossoms
    for (let i = 0; i < 22; i++) {
      const x = 20 + round(hash(i, 41) * 80);
      const y = 30 + round(hash(i, 43) * 72);
      rect(x, y, 3, 3, '#e98a1e');
      rect(x, y, 1, 1, '#ffd27a');
    }
    for (let i = 0; i < 10; i++) rect(24 + round(hash(i, 7) * 72), 28 + round(hash(i, 8) * 70), 2, 1, '#fbfbf6');
  });

  const gardenLamp = prop(40, 104, [8, 6], g => {
    const { rect, frame, shadow, ink } = g;
    shadow(20, 101, 8, 2);
    frame(15, 92, 11, 10, '#3a3d42');
    frame(18, 22, 5, 72, '#2c2f34');
    rect(19, 24, 1, 68, '#6b7078');
    // Flat dark cap with a frosted lantern box
    rect(4, 8, 33, 5, ink);
    rect(5, 9, 31, 2, '#4a4e55');
    frame(10, 13, 21, 11, '#dcdcd2');
    rect(12, 15, 17, 6, '#f6f3e6');
  });

  PC.WorldLayout.defineProps(PC.Worlds['shiraz-hafezieh'], {
    pavilion, shrubPot, shrubPotS, flowerPot, orangeTree, gardenLamp
  });
})(window);
