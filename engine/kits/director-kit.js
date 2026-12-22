/* ==========================================================================
   PixelCity Engine — kits/director-kit.js (Optional, Opt-In via manifest.js)
   Deterministic Timeline (Phases + One-Shot Cues) & Camera Keyframe Track
   Strict Zero-GC inside step(), seek(), and apply()
   ========================================================================== */
(function (global) {
  'use strict';

  const PixelCity = global.PixelCity = global.PixelCity || {};

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function easeProgress(u, ease) {
    if (ease === 'smoothstep' || ease === 'easeInOut') {
      return u * u * (3 - 2 * u);
    }
    return u;
  }

  function createTimeline(duration, phases, opts) {
    const safeDuration = Math.max(1e-6, typeof duration === 'number' && duration > 0 ? duration : 1);
    const phaseList = Array.isArray(phases) ? phases.slice() : [];
    let loop = (opts && typeof opts.loop === 'boolean') ? opts.loop : true;

    // Flatten all one-shot cues once into parallel typed/fixed arrays (Zero-GC at runtime)
    const rawCues = [];
    for (let i = 0; i < phaseList.length; i++) {
      const ph = phaseList[i];
      if (!ph || !Array.isArray(ph.cues)) continue;
      for (let j = 0; j < ph.cues.length; j++) {
        const c = ph.cues[j];
        if (!c || typeof c.at !== 'number') continue;
        rawCues.push({
          at: clamp(c.at, 0, safeDuration),
          id: c.id || '',
          fn: typeof c.fn === 'function' ? c.fn : null
        });
      }
    }
    rawCues.sort(function (a, b) {
      return a.at - b.at;
    });

    const cueCount = rawCues.length;
    const cueTimes = new Float64Array(cueCount);
    const cueIds = new Array(cueCount);
    const cueFns = new Array(cueCount);
    const cueFired = new Uint8Array(cueCount);
    for (let i = 0; i < cueCount; i++) {
      cueTimes[i] = rawCues[i].at;
      cueIds[i] = rawCues[i].id;
      cueFns[i] = rawCues[i].fn;
    }

    let time = 0;
    let started = false;

    function fireRange(lo, hi, includeLo) {
      for (let i = 0; i < cueCount; i++) {
        if (cueFired[i]) continue;
        const ct = cueTimes[i];
        const inRange = includeLo ? (ct >= lo && ct <= hi) : (ct > lo && ct <= hi);
        if (inRange) {
          cueFired[i] = 1;
          const fn = cueFns[i];
          if (fn) fn(ct, cueIds[i]);
        }
      }
    }

    return {
      step(dt) {
        if (!(dt > 0)) return time;
        const prev = time;
        const next = prev + dt;

        if (loop) {
          if (next >= safeDuration) {
            fireRange(prev, safeDuration, prev === 0 && !started);
            started = true;
            time = next % safeDuration;
            cueFired.fill(0);
            fireRange(0, time, true);
          } else {
            fireRange(prev, next, prev === 0 && !started);
            started = true;
            time = next;
          }
        } else {
          const clamped = next >= safeDuration ? safeDuration : next;
          fireRange(prev, clamped, prev === 0 && !started);
          started = true;
          time = clamped;
        }
        return time;
      },

      seek(t) {
        let target = typeof t === 'number' && Number.isFinite(t) ? t : 0;
        if (loop) {
          target = ((target % safeDuration) + safeDuration) % safeDuration;
        } else {
          target = clamp(target, 0, safeDuration);
        }
        time = target;
        started = target > 0;
        for (let i = 0; i < cueCount; i++) {
          cueFired[i] = cueTimes[i] < target ? 1 : 0;
        }
        return time;
      },

      reset() {
        time = 0;
        started = false;
        cueFired.fill(0);
      },

      setLoop(v) {
        loop = !!v;
      },

      getTime() {
        return time;
      },

      getDuration() {
        return safeDuration;
      },

      getNormalized() {
        return time / safeDuration;
      },

      getPhaseProgress(id) {
        for (let i = 0; i < phaseList.length; i++) {
          const ph = phaseList[i];
          if (!ph || ph.id !== id) continue;
          if (time <= ph.start) return 0;
          if (time >= ph.end) return 1;
          const span = ph.end - ph.start;
          return span > 0 ? (time - ph.start) / span : 1;
        }
        return 0;
      },

      getActivePhase() {
        for (let i = 0; i < phaseList.length; i++) {
          const ph = phaseList[i];
          if (!ph) continue;
          if (time >= ph.start && time < ph.end) return ph;
        }
        if (phaseList.length > 0 && time >= safeDuration) {
          return phaseList[phaseList.length - 1];
        }
        return null;
      }
    };
  }

  function createCameraTrack(keyframes) {
    const keys = [];
    if (Array.isArray(keyframes)) {
      for (let i = 0; i < keyframes.length; i++) {
        const k = keyframes[i];
        if (!k || typeof k.t !== 'number') continue;
        keys.push({
          t: k.t,
          x: typeof k.x === 'number' ? k.x : 0,
          y: typeof k.y === 'number' ? k.y : 0,
          hasViewW: typeof k.viewW === 'number',
          viewW: typeof k.viewW === 'number' ? k.viewW : 0,
          hasViewH: typeof k.viewH === 'number',
          viewH: typeof k.viewH === 'number' ? k.viewH : 0,
          ease: k.ease || 'smoothstep'
        });
      }
      keys.sort(function (a, b) {
        return a.t - b.t;
      });
    }

    return {
      apply(t, camera) {
        if (!camera || keys.length === 0) return false;
        const first = keys[0];
        const last = keys[keys.length - 1];

        if (keys.length === 1 || t <= first.t) {
          camera.x = first.x;
          camera.y = first.y;
          if (first.hasViewW) camera.viewW = first.viewW;
          if (first.hasViewH) camera.viewH = first.viewH;
          if (typeof camera._clamp === 'function') camera._clamp();
          return true;
        }

        if (t >= last.t) {
          camera.x = last.x;
          camera.y = last.y;
          if (last.hasViewW) camera.viewW = last.viewW;
          if (last.hasViewH) camera.viewH = last.viewH;
          if (typeof camera._clamp === 'function') camera._clamp();
          return true;
        }

        for (let i = 0; i < keys.length - 1; i++) {
          const k0 = keys[i];
          const k1 = keys[i + 1];
          if (t >= k0.t && t <= k1.t) {
            const span = k1.t - k0.t;
            const rawU = span > 0 ? (t - k0.t) / span : 1;
            const u = easeProgress(clamp(rawU, 0, 1), k0.ease);
            camera.x = lerp(k0.x, k1.x, u);
            camera.y = lerp(k0.y, k1.y, u);
            if (k0.hasViewW && k1.hasViewW) {
              camera.viewW = lerp(k0.viewW, k1.viewW, u);
            } else if (k0.hasViewW) {
              camera.viewW = k0.viewW;
            }
            if (k0.hasViewH && k1.hasViewH) {
              camera.viewH = lerp(k0.viewH, k1.viewH, u);
            } else if (k0.hasViewH) {
              camera.viewH = k0.viewH;
            }
            if (typeof camera._clamp === 'function') camera._clamp();
            return true;
          }
        }
        return false;
      }
    };
  }

  PixelCity.DirectorKit = {
    createTimeline: createTimeline,
    createCameraTrack: createCameraTrack
  };
})(window);
