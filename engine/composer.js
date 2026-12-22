/* ==========================================================================
   PixelCity Engine — composer.js (City-Agnostic)
   RegionMask (Spatial Tag Registry) & SceneComposer (Layer x Pass Pipeline)
   ========================================================================== */
(function (global) {
  'use strict';

  const PixelCity = global.PixelCity;
  const MathUtils = PixelCity.MathUtils;

  function _hitRegion(region, x, y) {
    if (x < region.minX || x > region.maxX || y < region.minY || y > region.maxY) {
      return false;
    }
    if (region.type === 'rect') {
      return true;
    }
    return MathUtils.pointInPolygon(x, y, region.polygon);
  }

  const RegionMask = {
    create() {
      const _regions = [];
      let _compiled = null;

      function invalidate() {
        _compiled = null;
      }

      return {
        clear() {
          _regions.length = 0;
          invalidate();
          return this;
        },

        addPoly(tag, polygon) {
          if (!tag || !polygon || polygon.length < 3) return this;
          let minX = Infinity;
          let minY = Infinity;
          let maxX = -Infinity;
          let maxY = -Infinity;
          for (let i = 0; i < polygon.length; i++) {
            const px = polygon[i][0];
            const py = polygon[i][1];
            if (px < minX) minX = px;
            if (py < minY) minY = py;
            if (px > maxX) maxX = px;
            if (py > maxY) maxY = py;
          }
          _regions.push({
            tag: tag,
            type: 'poly',
            polygon: polygon,
            minX: minX,
            minY: minY,
            maxX: maxX,
            maxY: maxY
          });
          invalidate();
          return this;
        },

        addRect(tag, x, y, w, h) {
          if (!tag || w <= 0 || h <= 0) return this;
          _regions.push({
            tag: tag,
            type: 'rect',
            x: x,
            y: y,
            w: w,
            h: h,
            minX: x,
            minY: y,
            maxX: x + w,
            maxY: y + h
          });
          invalidate();
          return this;
        },

        hasTagAt(x, y, tag) {
          for (let i = 0; i < _regions.length; i++) {
            const r = _regions[i];
            if (r.tag === tag && _hitRegion(r, x, y)) {
              return true;
            }
          }
          return false;
        },

        isBlocked(x, y, tags) {
          if (!tags) {
            for (let i = 0; i < _regions.length; i++) {
              if (_hitRegion(_regions[i], x, y)) return true;
            }
            return false;
          }
          if (typeof tags === 'string') {
            return this.hasTagAt(x, y, tags);
          }
          if (Array.isArray(tags)) {
            if (tags.length === 0) return false;
            for (let i = 0; i < _regions.length; i++) {
              const r = _regions[i];
              if (tags.indexOf(r.tag) !== -1 && _hitRegion(r, x, y)) {
                return true;
              }
            }
          }
          return false;
        },

        // Compile an optional pixel-center lookup table for high-volume
        // scatter and QA queries. The polygon list remains the source of truth.
        compile(width, height, tagRegistry) {
          const w = Math.max(0, width | 0);
          const h = Math.max(0, height | 0);
          const tags = Array.isArray(tagRegistry) ? tagRegistry.slice() : [];
          const tagIndex = Object.create(null);
          for (let i = 0; i < tags.length; i++) {
            if (typeof tags[i] === 'string' && tagIndex[tags[i]] === undefined) {
              tagIndex[tags[i]] = i;
            }
          }
          for (let i = 0; i < _regions.length; i++) {
            const tag = _regions[i].tag;
            if (tagIndex[tag] === undefined) {
              tagIndex[tag] = tags.length;
              tags.push(tag);
            }
          }
          const wordCount = Math.max(1, Math.ceil(tags.length / 32));
          const data = new Uint32Array(Math.max(0, w * h * wordCount));
          for (let ri = 0; ri < _regions.length; ri++) {
            const region = _regions[ri];
            const tagNo = tagIndex[region.tag];
            if (tagNo === undefined) continue;
            const word = tagNo >>> 5;
            const bit = 1 << (tagNo & 31);
            const x0 = Math.max(0, Math.floor(region.minX));
            const x1 = Math.min(w, Math.ceil(region.maxX));
            const y0 = Math.max(0, Math.floor(region.minY));
            const y1 = Math.min(h, Math.ceil(region.maxY));
            for (let y = y0; y < y1; y++) {
              for (let x = x0; x < x1; x++) {
                if (region.type !== 'rect' && !_hitRegion(region, x + 0.5, y + 0.5)) continue;
                const base = (y * w + x) * wordCount;
                data[base + word] |= bit;
              }
            }
          }
          _compiled = { width: w, height: h, tags: tags, tagIndex: tagIndex, wordCount: wordCount, data: data };
          return this;
        },

        compiledIsBlocked(x, y, tags) {
          if (!_compiled) return this.isBlocked(x, y, tags);
          const ix = Math.floor(x);
          const iy = Math.floor(y);
          if (ix < 0 || iy < 0 || ix >= _compiled.width || iy >= _compiled.height) return false;
          const base = (iy * _compiled.width + ix) * _compiled.wordCount;
          if (!tags) {
            for (let i = 0; i < _compiled.wordCount; i++) {
              if (_compiled.data[base + i] !== 0) return true;
            }
            return false;
          }
          if (typeof tags === 'string') {
            const tagNo = _compiled.tagIndex[tags];
            return tagNo !== undefined && (_compiled.data[base + (tagNo >>> 5)] & (1 << (tagNo & 31))) !== 0;
          }
          if (Array.isArray(tags)) {
            for (let i = 0; i < tags.length; i++) {
              const tagNo = _compiled.tagIndex[tags[i]];
              if (tagNo !== undefined && (_compiled.data[base + (tagNo >>> 5)] & (1 << (tagNo & 31))) !== 0) return true;
            }
          }
          return false;
        },

        getCompiled() {
          return _compiled;
        },

        dispose() {
          _regions.length = 0;
          invalidate();
          return this;
        },

        getRegions() {
          return _regions;
        }
      };
    }
  };

  const SceneComposer = {
    LAYERS: {
      L0_SKY: 0,
      L1_HORIZON: 10,
      L2_WATER_TERRAIN: 20,
      L3_DISTRICTS: 30,
      L4_ROADS_PLAZAS: 40,
      L5_LANDMARKS: 50,
      L6_FOLIAGE_LIGHTING: 60,
      L7_MICRO_DETAIL: 70
    },

    defineBackdrop(worldId, setupFn) {
      const world = PixelCity.Worlds[worldId];
      if (!world) {
        throw new Error('SceneComposer.defineBackdrop: unknown world "' + worldId + '"');
      }
      if (typeof setupFn !== 'function') {
        throw new Error('SceneComposer.defineBackdrop: setupFn must be a function');
      }
      world._backdropSetup = setupFn;
      if (!Array.isArray(world._backdropSetups)) {
        world._backdropSetups = [];
      }
      if (world._backdropSetups.indexOf(setupFn) === -1) {
        world._backdropSetups.push(setupFn);
      }
      world.renderBackdrop = function (ctx, cfg, mu, du, opts) {
        return SceneComposer.execute(world, ctx, opts);
      };
      return world;
    },

    execute(world, ctx, opts) {
      if (!world || !ctx) return null;
      const cfg = world.config || {};
      const mask = world._lastRegionMask || (world._lastRegionMask = RegionMask.create());
      mask.clear();

      // Auto-register static spatial regions declared in map-config.js
      if (Array.isArray(cfg.regions)) {
        for (let i = 0; i < cfg.regions.length; i++) {
          const reg = cfg.regions[i];
          if (!reg || !reg.tag) continue;
          if (Array.isArray(reg.polygon)) {
            mask.addPoly(reg.tag, reg.polygon);
          } else if (Array.isArray(reg.rect) && reg.rect.length >= 4) {
            mask.addRect(reg.tag, reg.rect[0], reg.rect[1], reg.rect[2], reg.rect[3]);
          } else if (
            typeof reg.x === 'number' &&
            typeof reg.y === 'number' &&
            typeof reg.w === 'number' &&
            typeof reg.h === 'number'
          ) {
            mask.addRect(reg.tag, reg.x, reg.y, reg.w, reg.h);
          }
        }
      }

      const kits = {
        MathUtils: PixelCity.MathUtils,
        DrawUtils: PixelCity.DrawUtils,
        ColorUtils: PixelCity.ColorUtils,
        PathUtils: PixelCity.PathUtils,
        PixelFont: PixelCity.PixelFont || null,
        SkyWaterKit: PixelCity.SkyWaterKit || null,
        TerrainKit: PixelCity.TerrainKit || null,
        ArchKit: PixelCity.ArchKit || null,
        FoliageKit: PixelCity.FoliageKit || null,
        ShaderKit: PixelCity.ShaderKit || null,
        RasterKit: PixelCity.RasterKit || null
      };

      const steps = [];
      let order = 0;
      const layersMap = this.LAYERS;

      const composer = {
        LAYERS: layersMap,
        mask: mask,

        pass(passNum, name, fn) {
          steps.push({
            pass: typeof passNum === 'number' && passNum > 0 ? passNum : 1,
            layer: 0,
            order: order++,
            name: name || '',
            fn: fn
          });
          return composer;
        },

        layer(layerOrder, passNum, name, fn) {
          let resolvedLayer = 0;
          if (typeof layerOrder === 'number') {
            resolvedLayer = layerOrder;
          } else if (typeof layerOrder === 'string' && typeof layersMap[layerOrder] === 'number') {
            resolvedLayer = layersMap[layerOrder];
          }
          steps.push({
            pass: typeof passNum === 'number' && passNum > 0 ? passNum : 1,
            layer: resolvedLayer,
            order: order++,
            name: name || '',
            fn: fn
          });
          return composer;
        }
      };

      const setups = Array.isArray(world._backdropSetups) && world._backdropSetups.length > 0
        ? world._backdropSetups
        : (typeof world._backdropSetup === 'function' ? [world._backdropSetup] : []);

      for (let i = 0; i < setups.length; i++) {
        setups[i](composer, cfg, kits);
      }

      if (cfg.regionMaskMode === 'compiled') {
        mask.compile(cfg.width || 1280, cfg.height || 720, cfg.regionMaskTags);
      }

      const maxPass = (opts && typeof opts.maxPass === 'number' && opts.maxPass > 0)
        ? opts.maxPass
        : Infinity;

      const activeSteps = [];
      for (let i = 0; i < steps.length; i++) {
        if (steps[i].pass <= maxPass) {
          activeSteps.push(steps[i]);
        }
      }

      activeSteps.sort(function (a, b) {
        if (a.pass !== b.pass) return a.pass - b.pass;
        if (a.layer !== b.layer) return a.layer - b.layer;
        return a.order - b.order;
      });

      for (let i = 0; i < activeSteps.length; i++) {
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = 1;
        if (typeof activeSteps[i].fn === 'function') {
          activeSteps[i].fn(ctx, mask, cfg, kits);
        }
      }

      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = 1;
      return mask;
    }
  };

  PixelCity.RegionMask = RegionMask;
  PixelCity.SceneComposer = SceneComposer;
})(window);
