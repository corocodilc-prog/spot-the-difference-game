/* ==========================================================================
   PixelCity Engine — kits/pixel-font.js (City-Agnostic)
   5-Row Bitmap Pixel Font Renderer (Signboards, LED Displays, Sky Writing)
   ========================================================================== */
(function (global) {
  'use strict';

  const PixelCity = global.PixelCity = global.PixelCity || {};

  // Crisp 5-row uppercase bitmap glyph definitions ('#' = filled pixel, '.' = empty)
  const GLYPHS = {
    A: ['.###.', '#...#', '#####', '#...#', '#...#'],
    B: ['####.', '#...#', '####.', '#...#', '####.'],
    C: ['.####', '#....', '#....', '#....', '.####'],
    D: ['####.', '#...#', '#...#', '#...#', '####.'],
    E: ['####',  '#...',  '###.',  '#...',  '####'],
    F: ['####',  '#...',  '###.',  '#...',  '#...'],
    G: ['.####', '#....', '#..##', '#...#', '.####'],
    H: ['#..#',  '#..#',  '####',  '#..#',  '#..#'],
    I: ['###',   '.#.',   '.#.',   '.#.',   '###'],
    J: ['..##',  '...#',  '...#',  '#..#',  '.##.'],
    K: ['#..#',  '#.#.',  '##..',  '#.#.',  '#..#'],
    L: ['#...',  '#...',  '#...',  '#...',  '####'],
    M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'],
    N: ['#...#', '##..#', '#.#.#', '#..##', '#...#'],
    O: ['.###.', '#...#', '#...#', '#...#', '.###.'],
    P: ['###.',  '#..#',  '###.',  '#...',  '#...'],
    Q: ['.###.', '#...#', '#.#.#', '#..#.', '.##.#'],
    R: ['###.',  '#..#',  '###.',  '#.#.',  '#..#'],
    S: ['.###',  '#...',  '.##.',  '...#',  '###.'],
    T: ['#####', '..#..', '..#..', '..#..', '..#..'],
    U: ['#..#',  '#..#',  '#..#',  '#..#',  '.##.'],
    V: ['#...#', '#...#', '#...#', '.#.#.', '..#..'],
    W: ['#...#', '#...#', '#.#.#', '##.##', '#...#'],
    X: ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
    Y: ['#...#', '.#.#.', '..#..', '..#..', '..#..'],
    Z: ['####',  '..#.',  '.#..',  '#...',  '####'],

    '0': ['.##.', '#..#', '#..#', '#..#', '.##.'],
    '1': ['.#.',  '##.',  '.#.',  '.#.',  '###'],
    '2': ['###.', '...#', '.##.', '#...', '####'],
    '3': ['###.', '...#', '.##.', '...#', '###.'],
    '4': ['#..#', '#..#', '####', '...#', '...#'],
    '5': ['####', '#...', '###.', '...#', '###.'],
    '6': ['.###', '#...', '###.', '#..#', '.##.'],
    '7': ['####', '...#', '..#.', '.#..', '.#..'],
    '8': ['.##.', '#..#', '.##.', '#..#', '.##.'],
    '9': ['.##.', '#..#', '.###', '...#', '###.'],

    '@': ['.#.#.', '#####', '#####', '.###.', '..#..'], // Heart
    '*': ['..#..', '#.#.#', '.###.', '#.#.#', '..#..'], // Star
    '!': ['#', '#', '#', '.', '#'],
    '?': ['###.', '...#', '.##.', '....', '.#..'],
    '-': ['...', '...', '###', '...', '...'],
    '/': ['..#', '..#', '.#.', '#..', '#..'],
    ':': ['.', '#', '.', '#', '.'],
    '.': ['.', '.', '.', '.', '#'],
    '&': ['.##..', '#..#.', '.##.#', '#..#.', '.##.#'],
    '+': ['...', '.#.', '###', '.#.', '...'],
    "'": ['#', '#', '.', '.', '.'],
    ' ': ['...', '...', '...', '...', '...'],
    '#': ['.#.#.', '#####', '.#.#.', '#####', '.#.#.']
  };

  function resolveGlyph(ch, customGlyphs) {
    if (customGlyphs && customGlyphs[ch]) return customGlyphs[ch];
    if (GLYPHS[ch]) return GLYPHS[ch];
    const upper = ch.toUpperCase();
    if (customGlyphs && customGlyphs[upper]) return customGlyphs[upper];
    return GLYPHS[upper] || null;
  }

  const PixelFont = {
    GLYPHS: GLYPHS,

    getGlyph(ch, customGlyphs) {
      if (!ch) return null;
      return resolveGlyph(ch, customGlyphs);
    },

    measureWidth(text, scale, charGap, customGlyphs, spaceWidth) {
      if (!text || typeof text !== 'string' || text.length === 0) return 0;
      const sc = Math.max(1, Math.round(scale || 1));
      const gap = typeof charGap === 'number' ? Math.round(charGap) : 1;
      const hasSpaceW = typeof spaceWidth === 'number';
      let total = 0;

      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === ' ' && hasSpaceW) {
          total += Math.round(spaceWidth);
        } else {
          const g = resolveGlyph(ch, customGlyphs);
          total += g ? g[0].length * sc : 3 * sc;
        }
        if (i < text.length - 1) total += gap;
      }
      return total;
    },

    drawGlyph(ctx, glyphRows, x, y, scale, color, outlineColor) {
      if (!ctx || !glyphRows || glyphRows.length === 0) return 0;
      const ix = Math.round(x);
      const iy = Math.round(y);
      const sc = Math.max(1, Math.round(scale || 1));
      const rows = glyphRows.length;
      const cols = glyphRows[0].length;

      // Pass 0: crisp 1px dark rim around every filled glyph pixel
      if (outlineColor) {
        ctx.fillStyle = outlineColor;
        for (let r = 0; r < rows; r++) {
          const row = glyphRows[r];
          const py = iy + r * sc - 1;
          for (let c = 0; c < cols; c++) {
            if (row[c] === '#') {
              ctx.fillRect(ix + c * sc - 1, py, sc + 2, sc + 2);
            }
          }
        }
      }

      // Pass 1: solid core glyph pixels
      ctx.fillStyle = color || '#ffffff';
      for (let r = 0; r < rows; r++) {
        const row = glyphRows[r];
        const py = iy + r * sc;
        for (let c = 0; c < cols; c++) {
          if (row[c] === '#') {
            ctx.fillRect(ix + c * sc, py, sc, sc);
          }
        }
      }

      return cols * sc;
    },

    drawText(ctx, text, x, y, opts) {
      if (!ctx || !text || typeof text !== 'string' || text.length === 0) return 0;
      const sc = (opts && opts.scale) ? Math.max(1, Math.round(opts.scale)) : 1;
      const gap = (opts && typeof opts.gap === 'number') ? Math.round(opts.gap) : 1;
      const spaceW = (opts && typeof opts.spaceWidth === 'number') ? Math.round(opts.spaceWidth) : undefined;
      const color = (opts && opts.color) ? opts.color : '#ffffff';
      const outlineColor = (opts && opts.outlineColor) ? opts.outlineColor : null;
      const align = (opts && opts.align) ? opts.align : 'left';
      const customGlyphs = (opts && opts.customGlyphs) ? opts.customGlyphs : null;

      const totalW = this.measureWidth(text, sc, gap, customGlyphs, spaceW);
      let curX = Math.round(x);
      if (align === 'center') {
        curX = Math.round(x - totalW * 0.5);
      } else if (align === 'right') {
        curX = Math.round(x - totalW);
      }
      const iy = Math.round(y);

      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === ' ') {
          curX += (typeof spaceW === 'number' ? spaceW : 3 * sc) + gap;
          continue;
        }
        const glyph = resolveGlyph(ch, customGlyphs);
        if (!glyph) {
          curX += 3 * sc + gap;
          continue;
        }
        curX += this.drawGlyph(ctx, glyph, curX, iy, sc, color, outlineColor) + gap;
      }

      return totalW;
    }
  };

  PixelCity.PixelFont = PixelFont;
})(window);
