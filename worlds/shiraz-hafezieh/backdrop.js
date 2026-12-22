/* Hafezieh rainy spring panorama: overcast Shiraz sky, Zagros ridges, stone
   pines and cypresses, the cream sandstone arcade with lattice arches and blue
   tile verse panels, broad wet terrace steps, the rain-soaked flagstone
   courtyard with column reflections, the west lawn and the east planting bed. */
(function (global) {
  'use strict';

  const PC = global.PixelCity;
  const hash = PC.MathUtils.hash2D;
  const round = Math.round;

  const PINE = ['#1a2b1c', '#25402a', '#345a34', '#4f7a42', '#7da35a'];
  const CYPRESS = ['#162619', '#1f3523', '#2b4a2f', '#3e6340', '#5d8456'];
  const SPRING = ['#3d6524', '#5f9230', '#8cbf3c', '#b6d94c', '#e0ee82'];
  const GOLDGREEN = ['#4a5e1c', '#73892a', '#a3b43a', '#c8cf52', '#eae88a'];

  function sky(g) {
    const { ctx, rect } = g;
    const bands = ['#a9aeb5', '#b0b5bb', '#b7bbc1', '#bec1c6', '#c4c7cb', '#cacccf', '#cfd1d3', '#d4d5d6', '#d8d8d8', '#dbdbda'];
    for (let i = 0; i < bands.length; i++) {
      rect(0, i * 36, 1280, 37, bands[i]);
      if (i > 0) PC.DrawUtils.drawDitherSeam(ctx, 0, i * 36 - 4, 1280, 4, bands[i], 0.5);
    }
    rect(0, 360, 1280, 120, '#dbdbda');
    // Low overcast cloud masses with darker rain bellies
    const greys = ['#a9adb4', '#b9bdc2', '#c8cbcf'];
    const spots = [[90, 70, 110], [360, 52, 130], [640, 84, 120], [930, 60, 140], [1190, 88, 110], [500, 150, 90], [1060, 170, 100], [220, 180, 90]];
    for (let i = 0; i < spots.length; i++) g.cloud(spots[i][0], spots[i][1], spots[i][2], greys, i * 7 + 3);
  }

  function ridge(g, x0, x1, base, peakFn, colors, seed) {
    const { rect } = g;
    for (let x = x0; x < x1; x++) {
      const top = round(peakFn(x));
      rect(x, top, 1, base - top, colors[1]);
      rect(x, top, 1, 2, colors[2]);
      // Gully streaks and scrub dots give the dry Zagros slopes texture
      if (hash(x, seed) > 0.82) rect(x, top + 3 + round(hash(x, seed + 1) * 20), 1, 6 + round(hash(x, seed + 2) * 14), colors[0]);
      if (hash(x, seed + 4) > 0.9) rect(x, top + 10 + round(hash(x, seed + 5) * 30), 2, 1, colors[3]);
    }
  }

  function zagros(g) {
    // Far ridge: hazy blue-grey
    ridge(g, 0, 1280, 350, x => 262 - 30 * Math.sin(x * 0.004 + 0.6) - 14 * Math.sin(x * 0.017) - (x > 900 ? (x - 900) * 0.09 : 0),
      ['#7f7c78', '#9d9893', '#b5b0a8', '#8a8780'], 11);
    // Near ridge on the right: warmer brown-grey with scrub
    ridge(g, 940, 1280, 350, x => 236 + 18 * Math.sin(x * 0.012) + 9 * Math.sin(x * 0.041) + (1280 - x) * 0.11,
      ['#6a6052', '#877b6a', '#a89b86', '#5f6a48'], 23);
    ridge(g, 0, 380, 350, x => 286 + 14 * Math.sin(x * 0.02 + 1) + 6 * Math.sin(x * 0.07),
      ['#776e60', '#928777', '#ada291', '#66704f'], 37);
    // Haze band at the foot of the mountains
    g.ctx.globalAlpha = 0.22;
    g.rect(0, 322, 1280, 26, '#d6d6d4');
    g.ctx.globalAlpha = 1;
  }

  function town(g) {
    const { rect, frame } = g;
    // Distant Shiraz rooftops peeking above the arcade
    const blocks = [[226, 300, 70, 46], [300, 312, 46, 34], [1000, 296, 90, 52], [1096, 306, 64, 42], [1168, 290, 70, 58]];
    for (const [x, y, w, h] of blocks) {
      frame(x, y, w, h, '#cdc3ae', '#8f8676');
      rect(x + 1, y + 1, w - 2, 2, '#e4dccb');
      for (let wx = x + 6; wx < x + w - 6; wx += 12) rect(wx, y + 10, 5, 7, '#8a8a88');
    }
    // Flat canopy on the right pavilion roof and a slim lamp mast
    rect(1160, 284, 86, 4, '#6c6a66');
    rect(1040, 276, 3, 50, '#7a746c');
    rect(1036, 272, 11, 6, '#9c8f7a');
  }

  function pine(g, x, base, topY, spread, seed) {
    const { rect, line, cluster, ink } = g;
    // Tall bare trunk of a Shiraz stone pine with a layered flat crown
    rect(x - 3, topY + 20, 7, base - topY - 20, ink);
    rect(x - 2, topY + 20, 2, base - topY - 20, '#8a5d44');
    rect(x, topY + 20, 3, base - topY - 20, '#5e3f30');
    line(x, topY + 50, x - spread * 0.6, topY + 18, ink, 2);
    line(x, topY + 44, x + spread * 0.6, topY + 12, ink, 2);
    for (let i = 0; i < 6; i++) {
      const dx = round((hash(i, seed) - 0.5) * spread * 1.6);
      const dy = round(hash(i, seed + 3) * 34);
      cluster(x + dx, topY + dy, 18 + round(hash(i, seed + 5) * 12), PINE, seed + i * 5);
    }
  }

  function cypress(g, x, base, topY, w, seed) {
    const { oval, cluster, rect } = g;
    const h = base - topY;
    // Dark flame-shaped body built from irregular foliage tufts
    for (let y = base - 6; y > topY; y -= 7) {
      const t = (y - topY) / h;
      const rw = Math.max(4, round(w * Math.pow(Math.sin(Math.min(1, t * 1.25 + 0.05) * Math.PI * 0.55), 1.2)));
      oval(x, y, rw, 6, CYPRESS[0]);
      for (let k = -1; k <= 1; k++) {
        const jx = round((hash(y + k, seed) - 0.5) * rw * 0.6);
        cluster(x + k * round(rw * 0.45) + jx, y - round(hash(y, seed + k + 3) * 3), Math.max(3, round(rw * 0.5)), CYPRESS, seed + y + k);
      }
      if (hash(y, seed + 9) > 0.6) rect(x - rw + 2, y - 2, 2, 3, CYPRESS[4]);
    }
    cluster(x, topY + 4, Math.max(3, round(w * 0.3)), CYPRESS, seed);
  }

  function broadleaf(g, x, base, r, colors, seed) {
    const { rect, cluster, ink } = g;
    rect(x - 2, base - r, 5, r, ink);
    rect(x - 1, base - r, 2, r, '#5e4a3a');
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      cluster(x + round(Math.cos(a) * r * 0.55), base - r - round(r * 0.5) + round(Math.sin(a) * r * 0.4), round(r * 0.55), colors, seed + i * 9);
    }
    cluster(x, base - r - round(r * 0.9), round(r * 0.55), colors, seed + 77);
  }

  function backTrees(g) {
    // Cypresses and pines rising behind the arcade wall
    cypress(g, 392, 360, 104, 34, 3);
    cypress(g, 486, 360, 150, 30, 5);
    cypress(g, 604, 380, 100, 36, 7);
    cypress(g, 728, 380, 146, 26, 9);
    cypress(g, 930, 380, 26, 40, 11);
    cypress(g, 1112, 360, 120, 34, 13);
    cypress(g, 34, 400, 40, 34, 15);
    pine(g, 236, 470, 90, 90, 21);
    pine(g, 300, 470, 120, 70, 25);
    pine(g, 1066, 440, 96, 90, 29);
    pine(g, 1232, 440, 92, 70, 33);
    broadleaf(g, 560, 400, 56, SPRING, 41);
    broadleaf(g, 1000, 420, 34, SPRING, 43);
  }

  function arcade(g) {
    const { rect, frame, arch, ink } = g;
    // Long cream sandstone wall
    rect(0, 344, 1280, 128, '#d8c39a');
    rect(0, 340, 1280, 6, ink);
    rect(0, 341, 1280, 3, '#efe2c4');
    rect(0, 344, 1280, 2, '#b49c72');
    for (let y = 350; y < 468; y += 8) rect(0, y, 1280, 1, '#cbb68c');
    // Raised east block of the enclosure
    frame(990, 316, 214, 30, '#d3be94');
    rect(991, 317, 212, 2, '#efe2c4');
    for (let x = 0; x < 1280; x += 86) {
      // Pilaster and pointed lattice arch bay
      rect(x, 346, 6, 124, '#c2ab80');
      rect(x + 1, 346, 2, 124, '#e6d6b2');
      const cx = x + 46;
      arch(cx, 462, 58, 76, '#5d4c38', '#ecdcb8', '#3a2f24');
      // Jali lattice: a grid of pale stone ring openings
      for (let ly = 400; ly < 460; ly += 6) {
        for (let lx = cx - 24 + ((ly >> 1) % 2 ? 3 : 0); lx < cx + 22; lx += 6) {
          const dx = lx - cx, top = 462 - 76 + 29 - Math.sqrt(Math.max(0, 29 * 29 - dx * dx));
          if (ly < top + 6) continue;
          rect(lx, ly, 4, 4, '#bda67c');
          rect(lx + 1, ly + 1, 2, 2, '#4a3c2c');
        }
      }
      // Blue tile verse panel above every second bay
      if ((x / 86) % 2 === 0) {
        frame(cx - 22, 352, 44, 11, '#2c5d9e', '#e8dcc0');
        for (let k = 0; k < 6; k++) {
          rect(cx - 18 + k * 6, 356 + (k % 2), 4, 1, '#f2f4f6');
          rect(cx - 16 + k * 6, 358, 1, 2, '#f2f4f6');
        }
      }
    }
    // Base course
    rect(0, 462, 1280, 10, '#a89270');
    rect(0, 462, 1280, 1, '#e3d2ae');
  }

  function wallFront(g) {
    const { cluster, rect } = g;
    // Low clipped hedge with spring flowers along the wall foot
    for (let x = 0; x < 1280; x += 14) {
      cluster(x, 464 + (x % 3), 9, PINE, x);
      if (hash(x, 3) > 0.6) rect(x - 2, 458, 2, 2, hash(x, 4) > 0.5 ? '#e05a6a' : '#f4f1e8');
    }
    // Bright spring trees in front of the arcade
    broadleaf(g, 448, 466, 30, SPRING, 51);
    broadleaf(g, 690, 470, 26, SPRING, 53);
    broadleaf(g, 1150, 470, 30, SPRING, 57);
    broadleaf(g, 286, 470, 40, GOLDGREEN, 58);
    broadleaf(g, 980, 470, 22, SPRING, 59);
    cypress(g, 372, 470, 330, 16, 60);
    cypress(g, 1040, 470, 340, 14, 62);
  }

  function leftGarden(g) {
    const { rect, poly, cluster, ink } = g;
    // The tall bare trunk of the old pine that frames the left of the view
    rect(112, 0, 16, 478, ink);
    rect(114, 0, 5, 478, '#8a5d44');
    rect(119, 0, 7, 478, '#5d3d2e');
    for (let y = 8; y < 470; y += 13) rect(115 + (y % 3), y, 8, 1, '#432b20');
    // Big golden-green garden trees around the lawn
    broadleaf(g, 160, 470, 74, GOLDGREEN, 61);
    broadleaf(g, 40, 480, 60, SPRING, 63);
    broadleaf(g, 228, 474, 52, SPRING, 65);
    broadleaf(g, 340, 472, 34, GOLDGREEN, 67);
    broadleaf(g, 520, 474, 30, GOLDGREEN, 69);
    // Lawn bed with stone curb
    poly([[0, 472], [178, 472], [178, 586], [150, 592], [150, 638], [0, 638]], '#5c8a34');
    for (let i = 0; i < 260; i++) {
      const x = round(hash(i, 71) * 176), y = 474 + round(hash(i, 73) * 162);
      if (x > 150 && y > 588) continue;
      rect(x, y, 3, 1, hash(i, 75) > 0.5 ? '#7aa847' : '#467228');
    }
    rect(150, 592, 2, 48, '#cfc5b0');
    rect(178, 472, 2, 116, '#cfc5b0');
    rect(0, 638, 152, 3, '#cfc5b0');
    rect(0, 641, 152, 1, ink);
    // Hedge clumps on the lawn
    for (let x = 6; x < 176; x += 16) cluster(x, 600 + (x % 5), 10, PINE, x + 3);
  }

  function eastBed(g) {
    const { rect, poly, cluster } = g;
    // Planting bed sweeping down the right edge behind the flower pots
    poly([[1200, 472], [1280, 472], [1280, 720], [1260, 720], [1102, 582], [1200, 582]], '#3f6a2a');
    for (let i = 0; i < 40; i++) {
      const t = i / 40;
      cluster(1116 + round(t * 160), 566 + round(t * 120), 12, PINE, i * 3);
      if (i % 3 === 0) cluster(1124 + round(t * 160), 560 + round(t * 120), 8, SPRING, i * 5);
    }
    // Lush foreground shrubbery mass hugging the right edge
    for (let y = 260; y < 620; y += 26) cluster(1266 - (y % 3) * 6, y, 30, SPRING, y);
    for (let y = 300; y < 560; y += 40) cluster(1252, y, 18, GOLDGREEN, y + 5);
    rect(1196, 472, 2, 110, '#cfc5b0');
  }

  function courtyard(g) {
    const { ctx, rect } = g;
    g.paving(470);
    // Rain sheen: pale sky reflections and darker wet patches across the flags
    for (let i = 0; i < 520; i++) {
      const x = round(hash(i, 81) * 1280);
      const y = 474 + round(Math.pow(hash(i, 83), 0.8) * 246);
      const w = 6 + round(hash(i, 85) * (12 + (y - 470) * 0.12));
      rect(x, y, w, 1, hash(i, 87) > 0.45 ? '#cfd0cf' : '#857e73');
    }
    // Puddles mirroring the grey sky
    const puddles = [[300, 690, 70, 7], [520, 664, 60, 6], [870, 690, 90, 8], [1000, 640, 50, 5], [220, 660, 40, 4], [760, 610, 54, 5]];
    for (const [x, y, rx, ry] of puddles) {
      g.oval(x, y, rx, ry, '#8e8a83');
      g.oval(x, y - 1, rx - 3, ry - 1, '#c9cbcc');
      rect(x - rx + 8, y - 2, rx, 1, '#e3e4e4');
    }
    // Long vertical reflections of the pavilion columns and the tree trunks in the wet stone
    const cols = [667, 757, 868, 934];
    ctx.globalAlpha = 0.32;
    for (let i = 0; i < cols.length; i++) {
      for (let y = 594; y < 720; y += 4) {
        if (hash(y, i + 3) < 0.25) continue;
        rect(cols[i] - 5 + round(hash(y, i) * 3), y, 9, 3, '#ece2c8');
      }
    }
    // Green-dark mirror images of the potted topiary beneath each pot
    const pots = [[694, 640, 28], [606, 704, 28], [478, 718, 20], [1012, 704, 20], [872, 520, 18]];
    for (let i = 0; i < pots.length; i++) {
      const [px, py, r] = pots[i];
      for (let y = py + 2; y < Math.min(720, py + 34); y += 2) {
        if (hash(y, i + 20) < 0.3) continue;
        rect(px - r + 6 + round(hash(y, i) * 4), y, (r - 6) * 2, 1, y < py + 10 ? '#7a4a30' : '#4f6a2c');
      }
    }
    for (let i = 0; i < 8; i++) {
      const x = 40 + round(hash(i, 91) * 1180);
      for (let y = 596; y < 720; y += 5) if (hash(y, i + 40) > 0.35) rect(x, y, 4, 3, '#4a5a3c');
    }
    ctx.globalAlpha = 1;
  }

  function steps(g) {
    const { rect, ink } = g;
    // Five broad terrace steps from the courtyard up to the tomb plinth
    for (let i = 0; i < 5; i++) {
      const top = 474 + i * 23;
      const left = 498 - i * 8, right = 1092 + i * 8;
      rect(left, top, right - left, 17, '#c3bba9');
      rect(left, top, right - left, 2, '#ddd6c6');
      rect(left, top + 17, right - left, 6, '#837a6b');
      rect(left, top + 22, right - left, 1, ink);
      rect(left - 1, top, 1, 23, ink);
      rect(right, top, 1, 23, ink);
      // Wet glare streaks on each tread
      for (let k = 0; k < 18; k++) {
        const x = left + round(hash(k, i + 50) * (right - left - 20));
        rect(x, top + 4 + round(hash(k, i + 60) * 10), 6 + round(hash(k, i + 70) * 18), 1, '#ebe8e0');
      }
    }
  }

  PC.SceneComposer.defineBackdrop('shiraz-hafezieh', (composer, cfg) => {
    const draw = ctx => PC.StreetKit.painter(ctx, cfg.palette);
    composer.pass(1, 'overcast sky, Zagros ridges, distant Shiraz rooftops and the wet courtyard ground', ctx => {
      const g = draw(ctx);
      sky(g);
      zagros(g);
      town(g);
      courtyard(g);
      steps(g);
    });
    composer.pass(2, 'cypresses and stone pines, sandstone lattice arcade with tile verse panels', ctx => {
      const g = draw(ctx);
      backTrees(g);
      arcade(g);
      wallFront(g);
    });
    composer.pass(3, 'west lawn with the old pine and golden-green trees, east planting bed', ctx => {
      const g = draw(ctx);
      leftGarden(g);
      eastBed(g);
    });
  });
})(window);
