/* Optional pack helpers. All expansion happens once, outside the animation loop. */
(function (global) {
  'use strict';

  function zone(id, name, x, y, w, h) {
    return { id, name, polygon: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] };
  }

  function story(id, name, x, y, first, second, radius = 39) {
    return { id, name, x, y, radius, pages: [first, second] };
  }

  // A guest has a foot position, optional trait and an optional walking circuit.
  function guests(groups, skins) {
    const result = [];
    for (const [group, entries] of Object.entries(groups)) {
      entries.forEach(([x, y, trait, route, dir], i) => {
        const n = result.length;
        const waypoints = route ? route.map(([x, y]) => ({ x, y })) : [];
        if (route) waypoints.push({ x, y });
        result.push({
          id: group + '_' + i, x, y, dir: dir || (route ? 'right' : 'down'),
          skin: skins[n % skins.length], traits: trait ? [trait] : [],
          speed: route ? 20 + (n * 7) % 17 : 0, pauseTime: 0.6 + (n % 6) * 0.35, waypoints
        });
      });
    }
    return result;
  }

  // Each instance is anchored at the center of its feet. Sprite bounds, sort
  // order and collision footprint can no longer drift when a prop moves.
  function defineProps(pack, types) {
    const cfg = pack.config;
    const used = new Set();
    for (const [type, cx, base] of cfg.placements) {
      const def = types[type];
      if (!def) throw new Error('Unknown prop type: ' + type);
      used.add(type);
      const id = type + '_' + cfg.foregroundProps.length;
      cfg.foregroundProps.push({
        id, type, x: cx - Math.floor(def.width / 2), y: base - def.height, yBase: base
      });
      if (def.footprint) {
        const [w, h] = def.footprint;
        cfg.colliders.push({ id, x: cx - Math.floor(w / 2), y: base - h, w, h });
      }
    }
    pack.buildSprites = function (atlas) {
      for (const type of used) {
        const def = types[type];
        const { canvas, ctx } = atlas.createOffscreen(def.width, def.height);
        def.draw(ctx, cfg.palette);
        atlas.props[type] = canvas;
      }
    };
  }

  global.PixelCity.WorldLayout = { zone, story, guests, defineProps };
})(window);
