/* ==========================================================================
   PixelCity Engine — world.js (City-Agnostic)
   CollisionSystem, Camera, DialogueSystem & Packed SpriteAtlas
   ========================================================================== */
(function (global) {
  'use strict';

  const PixelCity = global.PixelCity;
  const MathUtils = PixelCity.MathUtils;
  const SoundEngine = PixelCity.SoundEngine;

  // Dynamic accessor so engine modules work with ANY loaded city WorldPack
  const getConfig = () => PixelCity.activeWorld.config;

  const CollisionSystem = {
    isPointWalkable(x, y) {
      const cfg = getConfig();
      if (x < 10 || y < 14 || x > cfg.width - 10 || y > cfg.height - 6) {
        return false;
      }
      let insideWalkable = false;
      const zones = cfg.walkableZones || [];
      for (let i = 0; i < zones.length; i++) {
        if (MathUtils.pointInPolygon(x, y, zones[i].polygon)) {
          insideWalkable = true;
          break;
        }
      }
      if (!insideWalkable) return false;

      const cols = cfg.colliders || [];
      const fx = x - 4;
      const fy = y - 3;
      for (let i = 0; i < cols.length; i++) {
        const c = cols[i];
        if (MathUtils.aabbOverlap(fx, fy, 8, 6, c.x, c.y, c.w, c.h)) {
          return false;
        }
      }
      return true;
    },

    moveWithSlide(entity, dx, dy) {
      const nx = entity.x + dx;
      const ny = entity.y + dy;
      if (this.isPointWalkable(nx, ny)) {
        entity.x = nx;
        entity.y = ny;
        return true;
      }
      let moved = false;
      if (dx !== 0 && this.isPointWalkable(nx, entity.y)) {
        entity.x = nx;
        moved = true;
      }
      if (dy !== 0 && this.isPointWalkable(entity.x, ny)) {
        entity.y = ny;
        moved = true;
      }
      return moved;
    },

    getZoneName(x, y) {
      const cfg = getConfig();
      const zones = cfg.walkableZones || [];
      for (let i = 0; i < zones.length; i++) {
        if (zones[i] && zones[i].polygon && MathUtils.pointInPolygon(x, y, zones[i].polygon)) {
          return zones[i].name;
        }
      }
      return cfg.defaultZoneName ||
        (PixelCity.activeWorld && (PixelCity.activeWorld.defaultZoneName || PixelCity.activeWorld.name || PixelCity.activeWorld.title)) ||
        'City';
    }
  };

  const Camera = {
    x: 0,
    y: 0,
    viewW: 1280,
    viewH: 720,
    zoomIndex: 0,
    zoom: 1,

    init(target) {
      const cfg = getConfig();
      const defaultIdx = typeof cfg.defaultZoomIndex === 'number' ? cfg.defaultZoomIndex : 0;
      this.setZoomIndex(defaultIdx);
      if (target) this.snapTo(target.x, target.y);
    },

    cycleZoom() {
      const levels = getConfig().zoomLevels || [1];
      const next = (this.zoomIndex + 1) % levels.length;
      this.setZoomIndex(next);
      return this.zoom;
    },

    setZoomIndex(idx) {
      const cfg = getConfig();
      const levels = (cfg.zoomLevels && cfg.zoomLevels.length > 0) ? cfg.zoomLevels : [1];
      const safeIdx = MathUtils.clamp(idx | 0, 0, levels.length - 1);
      this.zoomIndex = safeIdx;
      this.zoom = levels[safeIdx] || 1;
      this.viewW = cfg.width / this.zoom;
      this.viewH = cfg.height / this.zoom;
      // Portrait: keep the full world height and crop a narrower window
      // (same idea as the 9:16 capture: full height, horizontal pan).
      const aspect = this.aspect;
      if (aspect > 0 && aspect < this.viewW / this.viewH) {
        this.viewW = Math.max(160, Math.round(this.viewH * aspect));
      }
      this._clamp();
    },

    aspect: 0,

    setAspect(aspect) {
      const next = (aspect > 0 && isFinite(aspect)) ? aspect : 0;
      if (Math.abs(next - this.aspect) < 0.001) return false;
      const cx = this.x + this.viewW * 0.5;
      const cy = this.y + this.viewH * 0.5;
      this.aspect = next;
      if (!PixelCity.activeWorld) return true;
      this.setZoomIndex(this.zoomIndex);
      this.snapTo(cx, cy);
      return true;
    },

    snapTo(tx, ty) {
      this.x = tx - this.viewW * 0.5;
      this.y = ty - this.viewH * 0.5;
      this._clamp();
    },

    follow(tx, ty, dt) {
      const goalX = tx - this.viewW * 0.5;
      const goalY = ty - this.viewH * 0.5;
      const factor = 1 - Math.exp(-8.5 * dt);
      this.x = MathUtils.lerp(this.x, goalX, factor);
      this.y = MathUtils.lerp(this.y, goalY, factor);
      this._clamp();
    },

    _clamp() {
      const cfg = getConfig();
      const maxX = Math.max(0, cfg.width - this.viewW);
      const maxY = Math.max(0, cfg.height - this.viewH);
      this.x = MathUtils.clamp(this.x, 0, maxX);
      this.y = MathUtils.clamp(this.y, 0, maxY);
    }
  };

  function toFaDigits(str) {
    return String(str).replace(/[0-9]/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
  }
  PixelCity.toFaDigits = toFaDigits;

  const DialogueSystem = {
    active: false,
    landmark: null,
    pageIndex: 0,
    charIndex: 0,
    charTimer: 0,
    charsPerSec: 48,
    _bound: false,

    elBox: null,
    elSpeaker: null,
    elPage: null,
    elText: null,
    elArrow: null,

    init() {
      this.elBox = document.getElementById('dialogue-box');
      this.elSpeaker = document.getElementById('dialogue-speaker');
      this.elPage = document.getElementById('dialogue-page');
      this.elText = document.getElementById('dialogue-text');
      this.elArrow = document.getElementById('dialogue-arrow');

      if (this.elBox && !this._bound) {
        this.elBox.addEventListener('click', () => {
          SoundEngine.unlock();
          if (this.active) this.advance();
        });
        this._bound = true;
      }
    },

    open(landmark) {
      if (!landmark || !landmark.pages || landmark.pages.length === 0) return;
      this.active = true;
      this.landmark = landmark;
      this.pageIndex = 0;
      this.charIndex = 0;
      this.charTimer = 0;
      if (this.elSpeaker) this.elSpeaker.textContent = landmark.name;
      this._syncPageLabel();
      if (this.elText) this.elText.textContent = '';
      if (this.elArrow) this.elArrow.style.visibility = 'hidden';
      if (this.elBox) this.elBox.classList.remove('hidden');
      SoundEngine.interact();
    },

    close() {
      this.active = false;
      this.landmark = null;
      if (this.elBox) this.elBox.classList.add('hidden');
      SoundEngine.click();
    },

    advance() {
      if (!this.active || !this.landmark) return;
      const fullText = this.landmark.pages[this.pageIndex];
      if (this.charIndex < fullText.length) {
        this.charIndex = fullText.length;
        if (this.elText) this.elText.textContent = fullText;
        if (this.elArrow) this.elArrow.style.visibility = 'visible';
        SoundEngine.click();
        return;
      }
      if (this.pageIndex + 1 < this.landmark.pages.length) {
        this.pageIndex += 1;
        this.charIndex = 0;
        this.charTimer = 0;
        this._syncPageLabel();
        if (this.elText) this.elText.textContent = '';
        if (this.elArrow) this.elArrow.style.visibility = 'hidden';
        SoundEngine.click();
      } else {
        this.close();
      }
    },

    _syncPageLabel() {
      if (this.elPage && this.landmark) {
        this.elPage.textContent = toFaDigits((this.pageIndex + 1) + '/' + this.landmark.pages.length);
      }
    },

    update(dt) {
      if (!this.active || !this.landmark) return;
      const fullText = this.landmark.pages[this.pageIndex];
      if (this.charIndex >= fullText.length) return;

      this.charTimer += dt * this.charsPerSec;
      const nextCount = Math.min(fullText.length, Math.floor(this.charTimer));
      if (nextCount > this.charIndex) {
        this.charIndex = nextCount;
        if (this.elText) this.elText.textContent = fullText.slice(0, this.charIndex);
        if (this.charIndex % 3 === 0) SoundEngine.blip();
        if (this.charIndex >= fullText.length && this.elArrow) {
          this.elArrow.style.visibility = 'visible';
        }
      }
    }
  };

  const STEP_SEQ = [0, 1, 0, 2];
  const BASE_OUTLINE = '#16110e';

  const SpriteAtlas = {
    baseSheet: null,
    extraSheet: null,
    extraSkinCount: 0,
    worldSprites: Object.create(null),
    props: Object.create(null),

    DIRS: ['down', 'up', 'left', 'right'],
    DIR_INDEX: { down: 0, up: 1, left: 2, right: 3 },

    SKINS: [
      { // 0: Player (teal parka, ochre scarf, leather pack)
        hair: '#2a1e17', hairHi: '#4a3629', skin: '#f0c79e',
        shirt: '#396369', shirtHi: '#528288', shirtShade: '#244145',
        accent: '#e29e56', pack: '#784c30', pants: '#3b322b', boots: '#1c1511', hat: null
      },
      { // 1: Sunset Photographer
        hair: '#3b291e', hairHi: '#5c4332', skin: '#ebbf96',
        shirt: '#5a6e3e', shirtHi: '#748a51', shirtShade: '#3c4a28',
        accent: '#ebd8b2', pack: '#2d2824', pants: '#333b42', boots: '#1f1915', hat: '#6b533b'
      },
      { // 2: Plaza Visitor (terracotta cardigan)
        hair: '#211915', hairHi: '#40322b', skin: '#f2cba5',
        shirt: '#a85942', shirtHi: '#c47158', shirtShade: '#783b2a',
        accent: '#f2dfc0', pack: '#8c694a', pants: '#455159', boots: '#261d17', hat: null
      },
      { // 3: Coffee Traveler (ochre trench)
        hair: '#4a3424', hairHi: '#6e503a', skin: '#e8bb92',
        shirt: '#bd8e55', shirtHi: '#d6a970', shirtShade: '#8a6438',
        accent: '#3e6269', pack: '#593e2b', pants: '#3b312a', boots: '#1c1511', hat: null
      },
      { // 4: Trail Hiker (khaki vest, crimson pack, cap)
        hair: '#241c18', hairHi: '#3d3029', skin: '#e8b98e',
        shirt: '#6b7a49', shirtHi: '#85965d', shirtShade: '#495431',
        accent: '#c25440', pack: '#a84434', pants: '#4d4133', boots: '#241b15', hat: '#46614e'
      },
      { // 5: Ridge Stroller (slate windbreaker)
        hair: '#332822', hairHi: '#524239', skin: '#eec49c',
        shirt: '#536f7c', shirtHi: '#6e8d9c', shirtShade: '#364b54',
        accent: '#deb880', pack: '#3d352e', pants: '#36302c', boots: '#1c1612', hat: null
      },
      { // 6: Observatory / Beacon Guide (charcoal blazer, gold badge)
        hair: '#26201c', hairHi: '#453b35', skin: '#f0c69e',
        shirt: '#3a424a', shirtHi: '#525c66', shirtShade: '#252b30',
        accent: '#e0b15a', pack: null, pants: '#2c3036', boots: '#171412', hat: '#2c3640'
      },
      { // 7: Sunset Tourist (warm mustard sweater)
        hair: '#382419', hairHi: '#593b2b', skin: '#f2caa2',
        shirt: '#c99342', shirtHi: '#e0ac5c', shirtShade: '#94692b',
        accent: '#f0e2c6', pack: '#694433', pants: '#3e4852', boots: '#211914', hat: '#8f4a3c'
      },
      { // 8: Evening Stroller (muted plum-brown coat)
        hair: '#241b1a', hairHi: '#423331', skin: '#ecc198',
        shirt: '#6e4950', shirtHi: '#8a6068', shirtShade: '#4a2f35',
        accent: '#e8cfa6', pack: null, pants: '#302c2a', boots: '#1a1513', hat: null
      }
    ],

    createOffscreen(w, h) {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      return { canvas: c, ctx: g };
    },

    _disposeCanvas(c) {
      if (c && typeof c.width === 'number') {
        c.width = 0;
        c.height = 0;
      }
    },

    disposeWorld() {
      for (const k in this.props) {
        this._disposeCanvas(this.props[k]);
      }
      for (const k in this.worldSprites) {
        this._disposeCanvas(this.worldSprites[k]);
      }
      this._disposeCanvas(this.extraSheet);
      this.props = Object.create(null);
      this.worldSprites = Object.create(null);
      this.extraSheet = null;
      this.extraSkinCount = 0;
    },

    init() {
      this.disposeWorld();
      if (!this.baseSheet) {
        this._buildBaseSheet();
      }
      const cfg = getConfig();
      if (cfg && Array.isArray(cfg.extraSkins) && cfg.extraSkins.length > 0) {
        const outCol = (cfg.palette && cfg.palette.outline) || BASE_OUTLINE;
        this._buildExtraSheet(cfg.extraSkins, outCol);
      }
      if (PixelCity.activeWorld && typeof PixelCity.activeWorld.buildSprites === 'function') {
        PixelCity.activeWorld.buildSprites(this, cfg);
      }
    },

    _buildBaseSheet() {
      // Single 256x240 packed atlas:
      // Rows 0..8 (sy = s * 24): 9 shared character skins x 4 dirs x 4 frames (16x24 each)
      // Row 9 (sy = 216): shadow (0, 216, 14x6), bubble[0] (16, 216, 14x17), bubble[1] (32, 216, 14x17)
      const { canvas, ctx } = this.createOffscreen(256, 240);
      for (let s = 0; s < this.SKINS.length; s++) {
        this._packSkinRow(ctx, s * 24, this.SKINS[s], BASE_OUTLINE);
      }
      this._drawShadowTo(ctx, 0, 216);
      this._drawBubbleTo(ctx, 16, 216, 0);
      this._drawBubbleTo(ctx, 32, 216, 1);
      this.baseSheet = canvas;
    },

    _buildExtraSheet(extraSkins, outlineCol) {
      const { canvas, ctx } = this.createOffscreen(256, extraSkins.length * 24);
      for (let s = 0; s < extraSkins.length; s++) {
        this._packSkinRow(ctx, s * 24, extraSkins[s], outlineCol);
      }
      this.extraSheet = canvas;
      this.extraSkinCount = extraSkins.length;
    },

    _packSkinRow(ctx, sy, pal, outlineCol) {
      for (let d = 0; d < this.DIRS.length; d++) {
        const dir = this.DIRS[d];
        for (let f = 0; f < 4; f++) {
          const sx = (d * 4 + f) * 16;
          this._drawCharFrameTo(ctx, sx, sy, pal, dir, STEP_SEQ[f], outlineCol);
        }
      }
    },

    _drawShadowTo(ctx, ox, oy) {
      ctx.fillStyle = 'rgba(18, 12, 8, 0.38)';
      ctx.fillRect(ox + 3, oy + 1, 8, 4);
      ctx.fillRect(ox + 1, oy + 2, 12, 2);
    },

    _drawBubbleTo(ctx, ox, oy, yOff) {
      ctx.fillStyle = '#140f0c';
      ctx.fillRect(ox + 2, oy + yOff, 10, 11);
      ctx.fillRect(ox + 1, oy + yOff + 1, 12, 9);
      ctx.fillRect(ox + 5, oy + 11 + yOff, 4, 2);
      ctx.fillRect(ox + 6, oy + 13 + yOff, 2, 2);

      ctx.fillStyle = '#f8e9cc';
      ctx.fillRect(ox + 3, oy + 2 + yOff, 8, 7);
      ctx.fillRect(ox + 2, oy + 3 + yOff, 10, 5);
      ctx.fillRect(ox + 6, oy + 9 + yOff, 2, 3);

      ctx.fillStyle = '#b84733';
      ctx.fillRect(ox + 6, oy + 3 + yOff, 2, 3);
      ctx.fillRect(ox + 6, oy + 7 + yOff, 2, 1);
    },

    _drawCharFrameTo(ctx, ox, oy, pal, dir, step, out) {
      const bob = step === 0 ? 0 : -1;
      const leftLegY = step === 1 ? 18 : 19;
      const rightLegY = step === 2 ? 18 : 19;
      const armL = step === 1 ? -1 : (step === 2 ? 1 : 0);
      const armR = -armL;

      const px = (x, y, w, h, col) => {
        ctx.fillStyle = col;
        ctx.fillRect(ox + x, oy + y, w, h);
      };

      if (pal.pack && dir === 'up') {
        px(5, 13 + bob, 6, 5, out);
        px(6, 14 + bob, 4, 3, pal.pack);
      } else if (pal.pack && dir === 'left') {
        px(10, 13 + bob, 3, 5, out);
        px(11, 14 + bob, 1, 3, pal.pack);
      } else if (pal.pack && dir === 'right') {
        px(3, 13 + bob, 3, 5, out);
        px(4, 14 + bob, 1, 3, pal.pack);
      }

      px(4, 3 + bob, 8, 8, out);
      px(5, 4 + bob, 6, 6, pal.skin);

      if (dir === 'down') {
        px(4, 3 + bob, 8, 3, pal.hair);
        px(5, 4 + bob, 6, 1, pal.hairHi);
        px(4, 5 + bob, 1, 3, pal.hair);
        px(11, 5 + bob, 1, 3, pal.hair);
        px(6, 7 + bob, 1, 2, out);
        px(9, 7 + bob, 1, 2, out);
      } else if (dir === 'up') {
        px(4, 3 + bob, 8, 7, pal.hair);
        px(5, 4 + bob, 6, 1, pal.hairHi);
      } else if (dir === 'left') {
        px(4, 3 + bob, 8, 3, pal.hair);
        px(8, 5 + bob, 4, 5, pal.hair);
        px(6, 7 + bob, 1, 2, out);
      } else {
        px(4, 3 + bob, 8, 3, pal.hair);
        px(4, 5 + bob, 4, 5, pal.hair);
        px(9, 7 + bob, 1, 2, out);
      }

      if (pal.hat) {
        px(4, 2 + bob, 8, 3, out);
        px(5, 3 + bob, 6, 1, pal.hat);
        if (dir === 'left') px(3, 4 + bob, 2, 1, out);
        if (dir === 'right') px(11, 4 + bob, 2, 1, out);
      }

      px(4, 11 + bob, 8, 2, out);
      px(5, 11 + bob, 6, 2, pal.accent);

      px(3, 12 + bob, 10, 7, out);
      px(4, 13 + bob, 8, 5, pal.shirt);
      px(5, 13 + bob, 6, 1, pal.shirtHi);
      px(4, 16 + bob, 8, 2, pal.shirtShade);
      if (dir === 'down') {
        px(7, 13 + bob, 2, 4, pal.accent);
      }

      if (dir === 'down' || dir === 'up') {
        px(2, 13 + bob + armL, 2, 5, out);
        px(3, 14 + bob + armL, 1, 3, pal.shirtShade);
        px(12, 13 + bob + armR, 2, 5, out);
        px(12, 14 + bob + armR, 1, 3, pal.shirtShade);
      } else {
        const ax = dir === 'left' ? 6 : 8;
        px(ax, 13 + bob + armL, 2, 5, pal.shirtShade);
      }

      px(4, leftLegY, 3, 4, out);
      px(5, leftLegY, 2, 3, pal.pants);
      px(4, leftLegY + 3, 3, 1, pal.boots);

      px(9, rightLegY, 3, 4, out);
      px(9, rightLegY, 2, 3, pal.pants);
      px(9, rightLegY + 3, 3, 1, pal.boots);
    },

    drawCharacter(ctx, skinIdx, dir, frameIdx, x, y, scale) {
      const baseCount = this.SKINS.length;
      const totalCount = baseCount + this.extraSkinCount;
      let idx = typeof skinIdx === 'number' ? (skinIdx | 0) : 0;
      if (idx < 0) idx = 0;
      else if (idx >= totalCount) idx = totalCount - 1;

      let sheet = this.baseSheet;
      let row = idx;
      if (idx >= baseCount && this.extraSheet) {
        sheet = this.extraSheet;
        row = idx - baseCount;
      }
      if (!sheet) return;

      const sc = (typeof scale === 'number' && scale > 0) ? scale : 1;
      const dirIdx = typeof dir === 'number' ? (dir & 3) : (this.DIR_INDEX[dir] || 0);
      const fIdx = (frameIdx | 0) & 3;
      const sx = (dirIdx * 4 + fIdx) * 16;
      const sy = row * 24;
      const dw = Math.round(16 * sc);
      const dh = Math.round(24 * sc);
      ctx.drawImage(
        sheet,
        sx, sy, 16, 24,
        Math.round(x - 8 * sc), Math.round(y - 22 * sc), dw, dh
      );
    },

    drawShadow(ctx, x, y, scale) {
      if (!this.baseSheet) return;
      const sc = (typeof scale === 'number' && scale > 0) ? scale : 1;
      const dw = Math.round(14 * sc);
      const dh = Math.round(6 * sc);
      ctx.drawImage(
        this.baseSheet,
        0, 216, 14, 6,
        Math.round(x - 7 * sc), Math.round(y - 3 * sc), dw, dh
      );
    },

    drawBubble(ctx, frameIdx, x, y) {
      if (!this.baseSheet) return;
      const sx = ((frameIdx | 0) & 1) === 0 ? 16 : 32;
      ctx.drawImage(this.baseSheet, sx, 216, 14, 17, Math.round(x), Math.round(y), 14, 17);
    }
  };

  PixelCity.CollisionSystem = CollisionSystem;
  PixelCity.Camera = Camera;
  PixelCity.DialogueSystem = DialogueSystem;
  PixelCity.SpriteAtlas = SpriteAtlas;
})(window);
