/* ==========================================================================
   PixelCity Engine — core.js (City-Agnostic)
   Namespace, Manifest Registry, MathUtils, ColorUtils, PathUtils, Sound & Input
   ========================================================================== */
(function (global) {
  'use strict';

  const PixelCity = global.PixelCity = global.PixelCity || {};
  if (!PixelCity.Worlds) PixelCity.Worlds = Object.create(null);
  if (!Array.isArray(PixelCity.Manifest)) PixelCity.Manifest = [];
  if (typeof PixelCity.activeWorld === 'undefined') PixelCity.activeWorld = null;

  const manifestIndex = new Map(PixelCity.Manifest.map((entry, i) => [entry.id, i]));

  PixelCity.getManifestEntry = function (id) {
    return this.Manifest[manifestIndex.get(id)];
  };

  PixelCity.getWorldIds = function () {
    return Array.from(new Set([...manifestIndex.keys(), ...Object.keys(this.Worlds)]));
  };

  PixelCity.registerWorld = function (id, pack) {
    const entry = this.getManifestEntry(id);
    if (entry) {
      pack.id = id;
      pack.name = pack.name || entry.name;
      pack.country = pack.country || entry.country;
      pack.title = pack.title || entry.title;
    }
    this.Worlds[id] = pack;
  };

  PixelCity.registerManifest = function (entries) {
    for (const entry of Array.isArray(entries) ? entries : [entries]) {
      if (!entry || !entry.id) continue;
      if (!manifestIndex.has(entry.id)) manifestIndex.set(entry.id, this.Manifest.length);
      this.Manifest[manifestIndex.get(entry.id)] = entry;
    }
  };

  const MathUtils = {
    _vecA: { x: 0, y: 0 },
    _vecB: { x: 0, y: 0 },
    _vecC: { x: 0, y: 0 },
    _box: { x: 0, y: 0, w: 0, h: 0 },

    clamp(v, min, max) {
      return v < min ? min : (v > max ? max : v);
    },

    lerp(a, b, t) {
      return a + (b - a) * t;
    },

    distSq(ax, ay, bx, by) {
      const dx = ax - bx;
      const dy = ay - by;
      return dx * dx + dy * dy;
    },

    pointInPolygon(px, py, poly) {
      let inside = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i][0];
        const yi = poly[i][1];
        const xj = poly[j][0];
        const yj = poly[j][1];
        const intersect = ((yi > py) !== (yj > py)) &&
          (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 0.0001) + xi);
        if (intersect) inside = !inside;
      }
      return inside;
    },

    aabbOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
      return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
    },

    hash2D(x, y) {
      let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
      n = (n ^ (n >>> 13)) * 1274126177;
      return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
    }
  };

  function _channelToHex(v) {
    const n = Math.max(0, Math.min(255, Math.round(v * 255)));
    return (n < 16 ? '0' : '') + n.toString(16);
  }

  const ColorUtils = {
    hslToHex(h, s, l) {
      const hh = ((h % 360) + 360) % 360;
      const ss = MathUtils.clamp(s, 0, 100) / 100;
      const ll = MathUtils.clamp(l, 0, 100) / 100;
      const c = (1 - Math.abs(2 * ll - 1)) * ss;
      const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
      const m = ll - c * 0.5;
      let r = 0;
      let g = 0;
      let b = 0;
      if (hh < 60) {
        r = c; g = x;
      } else if (hh < 120) {
        r = x; g = c;
      } else if (hh < 180) {
        g = c; b = x;
      } else if (hh < 240) {
        g = x; b = c;
      } else if (hh < 300) {
        r = x; b = c;
      } else {
        r = c; b = x;
      }
      return '#' + _channelToHex(r + m) + _channelToHex(g + m) + _channelToHex(b + m);
    },

    buildHueLUT(steps, sat, light) {
      const count = Math.max(1, (steps | 0) || 64);
      const s = typeof sat === 'number' ? sat : 82;
      const l = typeof light === 'number' ? light : 72;
      const lut = new Array(count);
      for (let i = 0; i < count; i++) {
        lut[i] = this.hslToHex((i * 360) / count, s, l);
      }
      return lut;
    },

    fillRectAlpha(ctx, x, y, w, h, hex, alpha) {
      if (alpha <= 0) return;
      const prevAlpha = ctx.globalAlpha;
      ctx.globalAlpha = alpha >= 1 ? 1 : alpha;
      ctx.fillStyle = hex;
      ctx.fillRect(x, y, w, h);
      ctx.globalAlpha = prevAlpha;
    }
  };

  ColorUtils.HUE_LUT_64 = ColorUtils.buildHueLUT(64, 82, 72);
  ColorUtils.HUE_LUT_BRIGHT_64 = ColorUtils.buildHueLUT(64, 92, 82);

  const PathUtils = {
    compile(pts) {
      if (!pts || pts.length === 0) {
        return { pts: [], segLens: [], cumLens: [0], totalLen: 0 };
      }
      const n = pts.length;
      const segLens = new Array(Math.max(0, n - 1));
      const cumLens = new Array(n);
      cumLens[0] = 0;
      let totalLen = 0;
      for (let i = 0; i < n - 1; i++) {
        const dx = pts[i + 1][0] - pts[i][0];
        const dy = pts[i + 1][1] - pts[i][1];
        const len = Math.hypot(dx, dy);
        segLens[i] = len;
        totalLen += len;
        cumLens[i + 1] = totalLen;
      }
      return { pts: pts, segLens: segLens, cumLens: cumLens, totalLen: totalLen };
    },

    sample(compiled, t, outVec) {
      const out = outVec || MathUtils._vecC;
      if (!compiled || !compiled.pts || compiled.pts.length === 0) {
        out.x = 0;
        out.y = 0;
        return out;
      }
      const pts = compiled.pts;
      const n = pts.length;
      if (n === 1 || compiled.totalLen <= 0) {
        out.x = pts[0][0];
        out.y = pts[0][1];
        return out;
      }
      const ct = MathUtils.clamp(t, 0, 1);
      if (ct <= 0) {
        out.x = pts[0][0];
        out.y = pts[0][1];
        return out;
      }
      if (ct >= 1) {
        out.x = pts[n - 1][0];
        out.y = pts[n - 1][1];
        return out;
      }

      const target = ct * compiled.totalLen;
      const cumLens = compiled.cumLens;
      let lo = 0;
      let hi = n - 2;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (cumLens[mid + 1] < target) {
          lo = mid + 1;
        } else {
          hi = mid;
        }
      }
      const segLen = compiled.segLens[lo];
      const loc = segLen > 0 ? (target - cumLens[lo]) / segLen : 0;
      out.x = MathUtils.lerp(pts[lo][0], pts[lo + 1][0], loc);
      out.y = MathUtils.lerp(pts[lo][1], pts[lo + 1][1], loc);
      return out;
    },

    sampleBySegment(compiled, t, outVec) {
      const out = outVec || MathUtils._vecC;
      const pts = Array.isArray(compiled) ? compiled : (compiled && compiled.pts);
      if (!pts || pts.length === 0) {
        out.x = 0;
        out.y = 0;
        return out;
      }
      const n = pts.length;
      if (n === 1) {
        out.x = pts[0][0];
        out.y = pts[0][1];
        return out;
      }
      const segs = n - 1;
      const ct = MathUtils.clamp(t, 0, 1);
      if (ct >= 1) {
        out.x = pts[segs][0];
        out.y = pts[segs][1];
        return out;
      }
      const f = ct * segs;
      const idx = Math.floor(f);
      const loc = f - idx;
      out.x = MathUtils.lerp(pts[idx][0], pts[idx + 1][0], loc);
      out.y = MathUtils.lerp(pts[idx][1], pts[idx + 1][1], loc);
      return out;
    }
  };

  const SoundEngine = {
    ctx: null,
    muted: false,

    unlock() {
      if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        try {
          this.ctx = new AudioCtx();
        } catch (e) {
          this.ctx = null;
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(function () {});
      }
    },

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    },

    playToneAt(freq, dur, type, vol, delaySec) {
      if (this.muted || !this.ctx) return;
      try {
        const start = this.ctx.currentTime + (delaySec || 0);
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type || 'square';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(vol || 0.036, start);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(start);
        osc.stop(start + dur);
      } catch (e) {
        // Ignore audio edge errors
      }
    },

    playTone(freq, dur, type, vol) {
      this.playToneAt(freq, dur, type, vol, 0);
    },

    blip() { this.playToneAt(540 + (Math.random() * 65), 0.03, 'square', 0.022, 0); },
    interact() {
      this.playToneAt(523.25, 0.06, 'square', 0.036, 0);
      this.playToneAt(659.25, 0.09, 'square', 0.032, 0.055);
    },
    click() { this.playToneAt(420, 0.04, 'triangle', 0.034, 0); },
    step() { this.playToneAt(130, 0.02, 'triangle', 0.014, 0); }
  };

  const InputManager = {
    keys: Object.create(null),
    mouseMapX: 0,
    mouseMapY: 0,
    mouseInside: false,

    onInteract: null,
    onZoomToggle: null,
    onDebugToggle: null,
    onMuteToggle: null,
    onHideUIToggle: null,
    onCanvasClick: null,
    onDevPassKey: null,
    onDevRefToggle: null,
    onDevRefAlpha: null,

    init(canvas) {
      window.addEventListener('keydown', (e) => {
        SoundEngine.unlock();
        const code = e.code;

        if (code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight' || code === 'Space') {
          e.preventDefault();
        }

        if (!this.keys[code]) {
          if (code === 'Space' || code === 'KeyE') {
            if (this.onInteract) this.onInteract();
          } else if (code === 'KeyZ') {
            if (this.onZoomToggle) this.onZoomToggle();
          } else if (code === 'KeyD') {
            if (this.onDebugToggle) this.onDebugToggle();
          } else if (code === 'KeyM') {
            if (this.onMuteToggle) this.onMuteToggle();
          } else if (code === 'KeyH') {
            if (this.onHideUIToggle) this.onHideUIToggle();
          } else if (code === 'Digit1') {
            if (this.onDevPassKey) this.onDevPassKey(1);
          } else if (code === 'Digit2') {
            if (this.onDevPassKey) this.onDevPassKey(2);
          } else if (code === 'Digit3') {
            if (this.onDevPassKey) this.onDevPassKey(3);
          } else if (code === 'Digit0') {
            if (this.onDevPassKey) this.onDevPassKey(0);
          } else if (code === 'KeyR') {
            if (this.onDevRefToggle) this.onDevRefToggle();
          } else if (code === 'BracketLeft') {
            if (this.onDevRefAlpha) this.onDevRefAlpha(-0.1);
          } else if (code === 'BracketRight') {
            if (this.onDevRefAlpha) this.onDevRefAlpha(0.1);
          }
        }
        this.keys[code] = true;
      }, { passive: false });

      window.addEventListener('keyup', (e) => {
        this.keys[e.code] = false;
      });

      window.addEventListener('blur', () => {
        for (const k in this.keys) this.keys[k] = false;
      });

      canvas.addEventListener('mousemove', (e) => {
        this._updateMouseCoords(canvas, e);
        this.mouseInside = true;
      });
      canvas.addEventListener('mouseleave', () => {
        this.mouseInside = false;
      });
      canvas.addEventListener('click', (e) => {
        SoundEngine.unlock();
        this._updateMouseCoords(canvas, e);
        if (this.onCanvasClick) this.onCanvasClick(this.mouseMapX, this.mouseMapY);
      });

      const dpadBtns = document.querySelectorAll('.dpad-btn');
      const dirToCode = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
      for (let i = 0; i < dpadBtns.length; i++) {
        const btn = dpadBtns[i];
        const keyCode = dirToCode[btn.getAttribute('data-dir')];
        const press = (ev) => {
          ev.preventDefault();
          SoundEngine.unlock();
          this.keys[keyCode] = true;
          btn.classList.add('is-pressed');
        };
        const release = (ev) => {
          ev.preventDefault();
          this.keys[keyCode] = false;
          btn.classList.remove('is-pressed');
        };
        btn.addEventListener('pointerdown', press);
        btn.addEventListener('pointerup', release);
        btn.addEventListener('pointerleave', release);
        btn.addEventListener('pointercancel', release);
      }

      const touchSprint = document.getElementById('touch-sprint');
      if (touchSprint) {
        touchSprint.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          this.keys.ShiftLeft = true;
          touchSprint.classList.add('is-active');
        });
        const endSprint = (e) => {
          e.preventDefault();
          this.keys.ShiftLeft = false;
          touchSprint.classList.remove('is-active');
        };
        touchSprint.addEventListener('pointerup', endSprint);
        touchSprint.addEventListener('pointercancel', endSprint);
      }

      const touchInteract = document.getElementById('touch-interact');
      if (touchInteract) {
        touchInteract.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          SoundEngine.unlock();
          if (this.onInteract) this.onInteract();
        });
      }
    },

    _updateMouseCoords(canvas, e) {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const normX = (e.clientX - rect.left) / rect.width;
      const normY = (e.clientY - rect.top) / rect.height;
      this.mouseMapX = Math.round(PixelCity.Camera.x + normX * PixelCity.Camera.viewW);
      this.mouseMapY = Math.round(PixelCity.Camera.y + normY * PixelCity.Camera.viewH);
    },

    getMoveVector(outVec) {
      let mx = 0;
      let my = 0;
      if (this.keys.KeyW || this.keys.ArrowUp) my -= 1;
      if (this.keys.KeyS || this.keys.ArrowDown) my += 1;
      if (this.keys.KeyA || this.keys.ArrowLeft) mx -= 1;
      if (this.keys.KeyD || this.keys.ArrowRight) mx += 1;

      if (mx !== 0 && my !== 0) {
        const inv = 0.70710678;
        mx *= inv;
        my *= inv * 0.78;
      }
      outVec.x = mx;
      outVec.y = my;
      return outVec;
    },

    isSprinting() {
      return !!(this.keys.ShiftLeft || this.keys.ShiftRight);
    }
  };

  PixelCity.MathUtils = MathUtils;
  PixelCity.ColorUtils = ColorUtils;
  PixelCity.PathUtils = PathUtils;
  PixelCity.SoundEngine = SoundEngine;
  PixelCity.InputManager = InputManager;
})(window);
