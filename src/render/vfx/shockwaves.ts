/** Rings that run across the pond, drawn at the exact radius and width the simulation uses. */
import type { SceneSystem } from '../contracts';
import type { Kit } from './kit';
import { hash } from './math';
import { COLORS } from './shading';

const MAX_SHOWN = 12;
const HOSTILE_HEIGHT = 0.95;
const FRIENDLY_HEIGHT = 0.4;
/** Seconds in which a ring that has run its course sinks back into the pond. */
const SINK = 0.22;

interface View {
  id: number;
  seen: boolean;
  ended: number;
  hostile: boolean;
  x: number;
  z: number;
  radius: number;
  maxRadius: number;
  width: number;
  /** Metres per second, measured, to let it run out. */
  speed: number;
}

export function createShockwaves(kit: Kit): SceneSystem {
  const { walls, clock } = kit;
  const views: View[] = Array.from({ length: MAX_SHOWN }, () => ({ id: 0, seen: false, ended: -1, hostile: false, x: 0, z: 0, radius: 0, maxRadius: 1, width: 1, speed: 0 }));

  const viewOf = (id: number): View | null => {
    let free: View | null = null;
    for (const view of views) {
      if (view.id === id) return view;
      if (!view.id && !free) free = view;
    }
    if (free) {
      free.id = id;
      free.ended = -1;
    }
    return free;
  };

  return {
    name: 'vfx.shockwaves',
    onEvent(event) {
      if (event.type === 'runStart') for (const view of views) view.id = 0;
    },
    update(frame, sim) {
      for (const view of views) view.seen = false;
      for (const wave of sim.shockwaves) {
        const view = viewOf(wave.id);
        if (!view) continue;
        view.seen = true;
        view.hostile = wave.hostile;
        view.x = wave.x;
        view.z = wave.z;
        view.radius = wave.pradius + (wave.radius - wave.pradius) * frame.foeAlpha;
        view.maxRadius = wave.maxRadius;
        view.width = wave.width;
        view.speed = (wave.radius - wave.pradius) * 60;
      }
      for (const view of views) {
        if (!view.id) continue;
        let left = 1;
        if (!view.seen) {
          if (view.ended < 0) view.ended = clock.now;
          left = 1 - (clock.now - view.ended) / SINK;
          if (left <= 0) {
            view.id = 0;
            continue;
          }
          view.radius += view.speed * left * clock.dt * 0.6;
        }
        const rising = Math.min(1, view.radius / 0.9);
        const seed = hash(view.id);
        if (view.hostile) {
          walls.draw('wave', view.x, 0, view.z, view.radius, view.width, HOSTILE_HEIGHT * rising * left, 0.28, COLORS.hostile, 0.8 * left, left, 1 - left, seed, clock.now);
        } else {
          // Harmless, so it can thin out on the way.
          const t = Math.min(1, view.radius / view.maxRadius);
          walls.draw('ripple', view.x, 0, view.z, view.radius, view.width, FRIENDLY_HEIGHT * rising * (1 - 0.6 * t) * left, 0, COLORS.soul, 0.35 * left, (1 - 0.6 * t) * left, 1 - left, seed, clock.now);
        }
      }
    },
    dispose() {},
  };
}
