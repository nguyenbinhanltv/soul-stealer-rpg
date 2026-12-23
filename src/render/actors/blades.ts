/** Shows every blade the simulation knows, the ronin's and those of his reflection, and lets the ones it drops fade away. */
import type { Vector3 } from 'three';
import { MAX_BLADES, RIVAL } from '../../game/config';
import type { BladeState } from '../../game/types';
import type { RenderContext, SceneSystem } from '../contracts';
import { HOSTILE_COLOR } from '../palette';
import { BladeView, loadForms } from './bladeView';
import { DrawnClock } from './clock';
import { missingShare } from './rival';

/** A new run replaces the whole fan while the old one is still fading. */
const VIEWS = MAX_BLADES * 2;

/** The bodies of the blades in one fan. */
class Fan {
  /** Blades that another one has taken in since the last frame. */
  readonly consumed = new Set<number>();
  private stamp = 0;

  constructor(private readonly views: readonly BladeView[]) {}

  show(blades: readonly BladeState[], dt: number, alpha: number, facing: number, eye: Vector3, veil = 0): void {
    const { consumed, views } = this;
    const stamp = ++this.stamp;
    for (const { id } of blades) {
      const view = this.viewOf(id);
      if (view) view.seen = stamp;
    }
    for (const view of views) if (view.id !== 0 && view.seen !== stamp) view.release(consumed.has(view.id));
    consumed.clear();
    for (const blade of blades) {
      let view = this.viewOf(blade.id);
      if (!view) {
        view = views.find((candidate) => !candidate.busy);
        if (!view) continue;
        view.take(blade);
      }
      view.follow(blade, dt, alpha, facing, eye, veil);
    }
    for (const view of views) {
      if (view.id === 0 && view.busy) view.fade(dt);
      view.mesh.visible = view.busy;
    }
  }

  private viewOf(id: number): BladeView | undefined {
    for (const view of this.views) if (view.id === id) return view;
    return undefined;
  }
}

const NONE: readonly BladeState[] = [];

export function createBlades(ctx: RenderContext): SceneSystem {
  const { assets, camera, env, scene } = ctx;
  const forms = loadForms(assets);
  const own = Array.from({ length: VIEWS }, () => new BladeView(env, forms));
  const fangs = Array.from({ length: RIVAL.blades[1] }, () => new BladeView(env, forms, HOSTILE_COLOR));
  const views = [...own, ...fangs];
  const fan = new Fan(own);
  const rival = new Fan(fangs);
  const clock = new DrawnClock();
  let rehearsed = false;
  views.forEach((view, i) => {
    view.rehearse(i);
    scene.add(view.mesh);
  });

  return {
    name: 'blades',
    onEvent(event) {
      if (event.type === 'bladeMerged') fan.consumed.add(event.consumedId);
    },
    update(frame, sim) {
      const dt = clock.advance(frame);
      // The first frame is a rehearsal behind the loading screen.
      if (!rehearsed) {
        rehearsed = true;
        return;
      }
      fan.show(sim.blades, dt, frame.alpha, sim.player.facing, camera.position);
      const host = sim.rival && sim.enemies.find(({ id }) => id === sim.rival?.enemyId);
      rival.show(sim.rival?.blades ?? NONE, frame.foeDt, frame.foeAlpha, host?.facing ?? 0, camera.position, host ? missingShare(host, frame.foeAlpha) : 0);
    },
    dispose() {
      for (const view of views) view.dispose();
      for (const shapes of Object.values(forms)) for (const shape of shapes) shape.dispose();
    },
  };
}
