/* Ordered, on-demand world scripts and selection. No rendering dependencies. */
(function (global) {
  'use strict';

  const PC = global.PixelCity;
  const scripts = new Map();
  const pending = new Map();
  const ready = new WeakSet();
  let selection = 0;

  function loadScript(src) {
    if (scripts.has(src)) return scripts.get(src);
    const promise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.async = false;
      script.onload = () => resolve();
      script.onerror = () => {
        script.remove();
        scripts.delete(src);
        reject(new Error('Failed to load world script: ' + src));
      };
      (document.body || document.head).appendChild(script);
    });
    scripts.set(src, promise);
    return promise;
  }

  async function loadPack(entry) {
    for (const src of entry.scripts) await loadScript(src);

    const pack = PC.Worlds[entry.id];
    if (!pack || pack.id !== entry.id || !pack.config || typeof pack.renderBackdrop !== 'function') {
      throw new Error('Incomplete world pack: ' + entry.id);
    }
    ready.add(pack);
    return pack;
  }

  // map-config.js registers early so later scripts can extend the same object.
  // A registry hit alone must never bypass a pending or failed script.
  function isReady(id) {
    const pack = PC.Worlds[id];
    return pack && (ready.has(pack) || !PC.getManifestEntry(id));
  }

  PC.loadWorld = function (id) {
    if (pending.has(id)) return pending.get(id);
    if (isReady(id)) return Promise.resolve(PC.Worlds[id]);
    const entry = PC.getManifestEntry(id);
    if (!entry || !Array.isArray(entry.scripts) || !entry.scripts.length) {
      return Promise.reject(new Error('Unknown PixelCity world pack: ' + id));
    }
    const promise = loadPack(entry).finally(() => pending.delete(id));
    pending.set(id, promise);
    return promise;
  };

  PC.switchWorld = async function (id) {
    const ticket = ++selection;
    const pack = await PC.loadWorld(id);
    if (ticket === selection && PC.activeWorld !== pack) PC.Game.activate(pack);
    return pack;
  };

  // Preserve synchronous boot for fully loaded and manually supplied packs.
  PC.boot = function (id) {
    if (!isReady(id)) return PC.switchWorld(id);
    ++selection;
    return PC.Game.activate(PC.Worlds[id]);
  };

  global.addEventListener('load', function () {
    const ids = PC.getWorldIds();
    if (!ids.length) return;
    const requested = (new URLSearchParams(global.location.search).get('city') || '').toLowerCase();
    const id = ids.find(key => key.toLowerCase() === requested) || ids[0];
    PC.switchWorld(id).catch(err => console.error('[PixelCity] Failed to boot ' + id, err));
  });
})(window);
