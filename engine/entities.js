/* ==========================================================================
   PixelCity Engine — entities.js (City-Agnostic)
   Unified EntityFactory (Perspective + Pluggable Traits) & Zero-GC EntityPool
   ========================================================================== */
(function (global) {
  'use strict';

  const PixelCity = global.PixelCity;
  const MathUtils = PixelCity.MathUtils;
  const SoundEngine = PixelCity.SoundEngine;
  const InputManager = PixelCity.InputManager;
  const CollisionSystem = PixelCity.CollisionSystem;
  const DialogueSystem = PixelCity.DialogueSystem;
  const SpriteAtlas = PixelCity.SpriteAtlas;

  const getConfig = () => PixelCity.activeWorld.config;

  const UMBRELLA_PALETTE = [
    { main: '#c95240', hi: '#e37766', shade: '#873326' },
    { main: '#4d878a', hi: '#73b0b3', shade: '#2f5759' },
    { main: '#d49a42', hi: '#edc06b', shade: '#916626' },
    { main: '#6e567d', hi: '#967aa8', shade: '#483754' },
    { main: '#578255', hi: '#7dab7b', shade: '#395738' },
    { main: '#c96b86', hi: '#e693ab', shade: '#874256' }
  ];

  const EntityFactory = {
    traits: Object.create(null),

    registerTrait(name, def) {
      if (!name || !def || typeof def !== 'object') return;
      this.traits[name] = def;
    },

    getPerspectiveScale(y) {
      const cfg = getConfig();
      const persp = cfg && cfg.perspective;
      if (!persp) return 1;
      const minY = typeof persp.minY === 'number' ? persp.minY : 0;
      const maxY = typeof persp.maxY === 'number' ? persp.maxY : cfg.height;
      const minScale = typeof persp.minScale === 'number' ? persp.minScale : 1;
      const maxScale = typeof persp.maxScale === 'number' ? persp.maxScale : 1;
      const span = maxY - minY;
      if (span <= 0) return maxScale;
      const t = MathUtils.clamp((y - minY) / span, 0, 1);
      return MathUtils.lerp(minScale, maxScale, t);
    },

    _resolveTraits(cfg, ent) {
      const names = [];
      if (cfg && Array.isArray(cfg.traits)) {
        for (let i = 0; i < cfg.traits.length; i++) {
          const n = cfg.traits[i];
          if (n && names.indexOf(n) === -1) names.push(n);
        }
      }
      if (cfg && cfg.cameraFlash && names.indexOf('photographer') === -1) {
        names.push('photographer');
      }
      if (cfg && cfg.isBusker && names.indexOf('busker') === -1) {
        names.push('busker');
      }
      const handlers = [];
      for (let i = 0; i < names.length; i++) {
        const def = this.traits[names[i]];
        if (def) {
          handlers.push(def);
          if (typeof def.init === 'function') def.init(ent);
        }
      }
      return handlers;
    },

    renderCharacter(ctx, ent) {
      const rx = Math.round(ent.x);
      const ry = Math.round(ent.y);
      const z = ent.z || 0;
      const drawY = z ? Math.round(ry - z) : ry;
      const scale = this.getPerspectiveScale(ent.y);
      SpriteAtlas.drawShadow(ctx, rx, ry, scale);
      SpriteAtlas.drawCharacter(ctx, ent.skin, ent.dir, ent.animFrame, rx, drawY, scale);

      const traits = ent._traits;
      if (traits) {
        for (let i = 0; i < traits.length; i++) {
          if (traits[i].render) {
            traits[i].render(ctx, ent, rx, drawY, scale);
          }
        }
      }
    },

    updateCharacterAnim(ent, moving, dt, sprintMul) {
      if (moving) {
        ent.animTimer += dt * 7.5 * sprintMul;
        if (ent.animTimer >= 1) {
          ent.animTimer -= 1;
          ent.animFrame = (ent.animFrame + 1) & 3;
          if (ent.isPlayer && (ent.animFrame === 1 || ent.animFrame === 3)) {
            SoundEngine.step();
          }
        }
      } else {
        ent.animFrame = 0;
        ent.animTimer = 0;
      }
    },

    pickFacing(dx, dy, fallback) {
      if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'left' : 'right';
      if (dy !== 0) return dy < 0 ? 'up' : 'down';
      return fallback;
    },

    createPlayer(spawn) {
      const ent = {
        id: 'player',
        isPlayer: true,
        skin: (spawn && typeof spawn.skin === 'number') ? spawn.skin : 0,
        x: spawn.x,
        y: spawn.y,
        yBase: spawn.y,
        dir: spawn.dir || 'down',
        walkSpeed: (spawn && spawn.walkSpeed) || 84,
        sprintSpeed: (spawn && spawn.sprintSpeed) || 148,
        animFrame: 0,
        animTimer: 0,
        flashTimer: 0,
        _traits: null,
        update(dt, elapsed) {
          const traits = this._traits;
          if (traits) {
            for (let i = 0; i < traits.length; i++) {
              if (traits[i].update) traits[i].update(this, dt, elapsed);
            }
          }
          if (DialogueSystem.active) {
            this.animFrame = 0;
            this.yBase = this.y;
            return;
          }
          const mv = InputManager.getMoveVector(MathUtils._vecA);
          const moving = mv.x !== 0 || mv.y !== 0;
          const sprinting = InputManager.isSprinting();
          const scale = EntityFactory.getPerspectiveScale(this.y);
          const speed = (sprinting ? this.sprintSpeed : this.walkSpeed) * scale;

          if (moving) {
            this.dir = EntityFactory.pickFacing(mv.x, mv.y, this.dir);
            CollisionSystem.moveWithSlide(this, mv.x * speed * dt, mv.y * speed * dt);
          }
          EntityFactory.updateCharacterAnim(this, moving, dt, sprinting ? 1.45 : 1);
          this.yBase = this.y;
        },
        render(ctx) {
          EntityFactory.renderCharacter(ctx, this);
        }
      };
      ent._traits = this._resolveTraits(spawn, ent);
      return ent;
    },

    createNPC(cfg) {
      const ent = {
        id: cfg.id,
        isPlayer: false,
        skin: cfg.skin,
        x: cfg.x,
        y: cfg.y,
        yBase: cfg.y,
        dir: cfg.dir || 'down',
        speed: typeof cfg.speed === 'number' ? cfg.speed : 34,
        waypoints: cfg.waypoints,
        wpIndex: 0,
        pauseTime: typeof cfg.pauseTime === 'number' ? cfg.pauseTime : 2.0,
        waitTimer: (typeof cfg.pauseTime === 'number' ? cfg.pauseTime : 2.0) * 0.5,
        animFrame: 0,
        animTimer: 0,
        cameraFlash: !!cfg.cameraFlash,
        isBusker: !!cfg.isBusker,
        umbrellaColor: cfg.umbrellaColor || null,
        traitData: cfg.traitData || null,
        flashCooldown: 0,
        flashTimer: 0,
        _traits: null,
        update(dt, elapsed) {
          const traits = this._traits;
          if (traits) {
            for (let i = 0; i < traits.length; i++) {
              if (traits[i].update) traits[i].update(this, dt, elapsed);
            }
          }

          if (!this.waypoints || this.waypoints.length < 2 || this.speed <= 0) {
            this.yBase = this.y;
            return;
          }
          if (this.waitTimer > 0) {
            this.waitTimer -= dt;
            EntityFactory.updateCharacterAnim(this, false, dt, 1);
            this.yBase = this.y;
            return;
          }
          const target = this.waypoints[this.wpIndex];
          const dx = target.x - this.x;
          const dy = target.y - this.y;
          const dist = Math.hypot(dx, dy);

          if (dist < 4.0) {
            this.wpIndex = (this.wpIndex + 1) % this.waypoints.length;
            this.waitTimer = this.pauseTime;
            EntityFactory.updateCharacterAnim(this, false, dt, 1);
          } else {
            const scale = EntityFactory.getPerspectiveScale(this.y);
            const step = Math.min(dist, this.speed * scale * dt);
            const vx = (dx / dist) * step;
            const vy = (dy / dist) * step;
            this.dir = EntityFactory.pickFacing(dx, dy, this.dir);
            const moved = CollisionSystem.moveWithSlide(this, vx, vy);
            if (!moved) {
              this.wpIndex = (this.wpIndex + 1) % this.waypoints.length;
              this.waitTimer = 0.8;
            }
            EntityFactory.updateCharacterAnim(this, moved, dt, 0.85);
          }
          this.yBase = this.y;
        },
        render(ctx) {
          EntityFactory.renderCharacter(ctx, this);
        }
      };
      ent._traits = this._resolveTraits(cfg, ent);
      return ent;
    },

    createProp(cfg) {
      return {
        id: cfg.id,
        x: cfg.x,
        y: cfg.y,
        yBase: cfg.yBase,
        sprite: SpriteAtlas.props[cfg.type],
        update() {},
        render(ctx) {
          if (this.sprite) ctx.drawImage(this.sprite, this.x, this.y);
        }
      };
    },

    createCableCar(cfg) {
      return {
        id: cfg.id,
        ax: cfg.ax, ay: cfg.ay,
        bx: cfg.bx, by: cfg.by,
        phase: cfg.phase,
        speed: cfg.speed,
        x: cfg.ax,
        y: cfg.ay,
        yBase: 680,
        update(dt) {
          this.phase = (this.phase + dt * this.speed) % 1;
          const t = 0.5 - 0.5 * Math.cos(this.phase * Math.PI * 2);
          this.x = MathUtils.lerp(this.ax, this.bx, t);
          this.y = MathUtils.lerp(this.ay, this.by, t);
          this.yBase = this.y + 34;
        },
        render(ctx) {
          const sprite = SpriteAtlas.worldSprites.cableCar || SpriteAtlas.props.cableCar;
          if (sprite) ctx.drawImage(sprite, Math.round(this.x - 18), Math.round(this.y));
        }
      };
    },

    createFerry(cfg) {
      return {
        x: cfg.x,
        y: cfg.y,
        dir: cfg.dir,
        speed: cfg.speed,
        minX: cfg.minX,
        maxX: cfg.maxX,
        update(dt) {
          this.x += this.dir * this.speed * dt;
          if (this.x > this.maxX) this.dir = -1;
          else if (this.x < this.minX) this.dir = 1;
        },
        render(ctx) {
          const fx = Math.round(this.x);
          const fy = Math.round(this.y);
          const wakeX = this.dir > 0 ? fx - 14 : fx + 14;
          ctx.globalAlpha = 0.65;
          ctx.fillStyle = '#f2f5f0';
          ctx.fillRect(wakeX, fy + 3, 14, 1);
          ctx.fillRect(wakeX + (this.dir > 0 ? 4 : 0), fy + 4, 10, 1);
          ctx.globalAlpha = 1;

          ctx.fillStyle = getConfig().palette.outline;
          ctx.fillRect(fx, fy, 15, 5);
          ctx.fillStyle = '#e8dfd1';
          ctx.fillRect(fx + 1, fy + 1, 13, 3);
          ctx.fillStyle = '#3a626b';
          ctx.fillRect(fx + 3, fy + 1, 8, 1);
          ctx.fillStyle = '#d97852';
          ctx.fillRect(fx + 1, fy + 3, 13, 1);
        }
      };
    },

    createBird(cfg) {
      return {
        x: cfg.x,
        y: cfg.y,
        baseY: cfg.y,
        speed: cfg.speed,
        amp: cfg.amp,
        phase: cfg.phase,
        flap: 0,
        update(dt, elapsed) {
          this.x += this.speed * dt;
          if (this.x > getConfig().width + 20) this.x = -20;
          this.y = this.baseY + Math.sin(elapsed * 1.4 + this.phase) * this.amp;
          this.flap = Math.floor(elapsed * 5 + this.phase) & 1;
        },
        render(ctx) {
          const rx = Math.round(this.x);
          const ry = Math.round(this.y);
          ctx.fillStyle = '#3b2920';
          if (this.flap === 0) {
            ctx.fillRect(rx - 4, ry - 2, 3, 2);
            ctx.fillRect(rx - 1, ry, 2, 2);
            ctx.fillRect(rx + 1, ry - 2, 3, 2);
          } else {
            ctx.fillRect(rx - 4, ry, 3, 2);
            ctx.fillRect(rx - 1, ry - 2, 2, 2);
            ctx.fillRect(rx + 1, ry, 3, 2);
          }
        }
      };
    }
  };

  // Built-in Pluggable NPC Traits
  EntityFactory.registerTrait('photographer', {
    init(ent) {
      ent.flashCooldown = 2.5 + Math.random() * 4.0;
      ent.flashTimer = 0;
    },
    update(ent, dt) {
      if (ent.flashTimer > 0) ent.flashTimer -= dt;
      ent.flashCooldown -= dt;
      if (ent.flashCooldown <= 0 && ent.animFrame === 0) {
        ent.flashTimer = 0.16;
        ent.flashCooldown = 4.2 + Math.random() * 4.5;
      }
    },
    render(ctx, ent, rx, ry, scale) {
      if (ent.flashTimer > 0) {
        const fx = Math.round(rx + (ent.dir === 'left' ? -10 * scale : (ent.dir === 'right' ? 10 * scale : 0)));
        const fy = Math.round(ry - 15 * scale);
        ctx.fillStyle = '#fff9e0';
        ctx.fillRect(fx - 3, fy, 7, 1);
        ctx.fillRect(fx, fy - 3, 1, 7);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(fx - 1, fy - 1, 3, 3);
      }
    }
  });

  EntityFactory.registerTrait('busker', {
    render(ctx, ent, rx, ry, scale) {
      const elapsed = PixelCity.Game ? PixelCity.Game.elapsed : 0;
      // Acoustic guitar across torso
      const gw = Math.max(4, Math.round(6 * scale));
      const gh = Math.max(3, Math.round(4 * scale));
      ctx.fillStyle = '#4a2b18';
      ctx.fillRect(Math.round(rx - 3 * scale), Math.round(ry - 10 * scale), gw, gh);
      ctx.fillStyle = '#c98849';
      ctx.fillRect(Math.round(rx - 2 * scale), Math.round(ry - 9 * scale), Math.max(2, gw - 2), Math.max(2, gh - 2));
      // Floating animated music note
      const t = (elapsed * 0.65) % 1;
      const nx = Math.round(rx + 6 * scale + Math.sin(elapsed * 3) * 2);
      const ny = Math.round(ry - 24 * scale - t * 14);
      ctx.fillStyle = '#ffe599';
      ctx.fillRect(nx, ny, 2, 4);
      ctx.fillRect(nx - 2, ny + 3, 2, 2);
      ctx.fillRect(nx + 1, ny, 2, 1);
    }
  });

  EntityFactory.registerTrait('umbrella', {
    init(ent) {
      if (!ent.umbrellaColor) {
        const idx = Math.abs((ent.skin | 0) + Math.round(ent.x || 0)) % UMBRELLA_PALETTE.length;
        ent._umbrellaPal = UMBRELLA_PALETTE[idx];
      } else {
        ent._umbrellaPal = { main: ent.umbrellaColor, hi: '#f2eadc', shade: '#2b2420' };
      }
    },
    render(ctx, ent, rx, ry, scale) {
      const pal = ent._umbrellaPal || UMBRELLA_PALETTE[0];
      const out = (getConfig().palette && getConfig().palette.outline) || '#16110e';
      const bob = (ent.animFrame === 1 || ent.animFrame === 3) ? -1 : 0;
      const cy = Math.round(ry - 23 * scale + bob);
      const halfW = Math.max(6, Math.round(9 * scale));
      const domeH = Math.max(4, Math.round(5 * scale));
      const shaftX = Math.round(rx + (ent.dir === 'left' ? -2 : 2) * scale);

      // Handle shaft
      ctx.fillStyle = out;
      ctx.fillRect(shaftX, cy, 1, Math.max(6, Math.round(12 * scale)));

      // Canopy outline + stepped 16-bit dome
      ctx.fillStyle = out;
      ctx.fillRect(rx - halfW - 1, cy - 2, halfW * 2 + 2, 4);
      ctx.fillRect(rx - halfW + 1, cy - domeH, halfW * 2 - 2, domeH);
      ctx.fillRect(rx - 1, cy - domeH - 1, 2, 2);

      // Shade rim, main fabric, highlight rib
      ctx.fillStyle = pal.shade;
      ctx.fillRect(rx - halfW, cy, halfW * 2, 1);
      ctx.fillStyle = pal.main;
      ctx.fillRect(rx - halfW, cy - 1, halfW * 2, 2);
      ctx.fillRect(rx - halfW + 2, cy - domeH + 1, halfW * 2 - 4, Math.max(1, domeH - 2));
      ctx.fillStyle = pal.hi;
      ctx.fillRect(rx - Math.floor(halfW * 0.6), cy - domeH + 1, Math.max(3, Math.floor(halfW * 0.7)), 2);
    }
  });

  const EntityPool = {
    player: null,
    npcs: [],
    cableCars: [],
    ferries: [],
    birds: [],
    props: [],
    customEntities: [],
    ySortList: [],

    dispose() {
      this.player = null;
      this.npcs.length = 0;
      this.cableCars.length = 0;
      this.ferries.length = 0;
      this.birds.length = 0;
      this.props.length = 0;
      for (let i = 0; i < this.customEntities.length; i++) {
        if (this.customEntities[i] && typeof this.customEntities[i].dispose === 'function') {
          this.customEntities[i].dispose();
        }
      }
      this.customEntities.length = 0;
      this.ySortList.length = 0;
    },

    init() {
      this.dispose();
      const cfg = getConfig();
      const spawn = cfg.spawn || { x: Math.round(cfg.width * 0.5), y: Math.round(cfg.height * 0.5), dir: 'down' };
      this.player = EntityFactory.createPlayer(spawn);

      const npcSpawns = cfg.npcSpawns || [];
      for (let i = 0; i < npcSpawns.length; i++) {
        this.npcs.push(EntityFactory.createNPC(npcSpawns[i]));
      }
      const cableCars = cfg.cableCars || [];
      for (let i = 0; i < cableCars.length; i++) {
        this.cableCars.push(EntityFactory.createCableCar(cableCars[i]));
      }
      const ferries = cfg.ferries || [];
      for (let i = 0; i < ferries.length; i++) {
        this.ferries.push(EntityFactory.createFerry(ferries[i]));
      }
      const birds = cfg.birds || [];
      for (let i = 0; i < birds.length; i++) {
        this.birds.push(EntityFactory.createBird(birds[i]));
      }
      const props = cfg.foregroundProps || [];
      for (let i = 0; i < props.length; i++) {
        this.props.push(EntityFactory.createProp(props[i]));
      }
      if (PixelCity.activeWorld && typeof PixelCity.activeWorld.createEntities === 'function') {
        const created = PixelCity.activeWorld.createEntities(EntityFactory, cfg) || [];
        for (let i = 0; i < created.length; i++) {
          this.customEntities.push(created[i]);
        }
      }

      this.ySortList.push(this.player);
      for (let i = 0; i < this.npcs.length; i++) this.ySortList.push(this.npcs[i]);
      for (let i = 0; i < this.props.length; i++) this.ySortList.push(this.props[i]);
      for (let i = 0; i < this.cableCars.length; i++) this.ySortList.push(this.cableCars[i]);
      for (let i = 0; i < this.customEntities.length; i++) this.ySortList.push(this.customEntities[i]);
    },

    updateAll(dt, elapsed) {
      if (this.player) this.player.update(dt, elapsed);
      for (let i = 0; i < this.npcs.length; i++) this.npcs[i].update(dt, elapsed);
      for (let i = 0; i < this.cableCars.length; i++) this.cableCars[i].update(dt, elapsed);
      for (let i = 0; i < this.ferries.length; i++) this.ferries[i].update(dt, elapsed);
      for (let i = 0; i < this.birds.length; i++) this.birds[i].update(dt, elapsed);
      for (let i = 0; i < this.customEntities.length; i++) {
        if (this.customEntities[i].update) this.customEntities[i].update(dt, elapsed);
      }
    },

    sortByY() {
      const arr = this.ySortList;
      for (let i = 1; i < arr.length; i++) {
        const cur = arr[i];
        let j = i - 1;
        while (j >= 0 && arr[j].yBase > cur.yBase) {
          arr[j + 1] = arr[j];
          j--;
        }
        arr[j + 1] = cur;
      }
    }
  };

  PixelCity.EntityFactory = EntityFactory;
  PixelCity.EntityPool = EntityPool;
})(window);
