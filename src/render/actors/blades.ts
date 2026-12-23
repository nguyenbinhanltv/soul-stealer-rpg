/** Shows every blade the simulation knows, and lets those it drops fade away. */
import { MAX_BLADES } from '../../game/config';
import type { RenderContext, SceneSystem } from '../contracts';
import { BladeView, loadForms } from './bladeView';
import { DrawnClock } from './clock';

/** A new run replaces the whole fan while the old one is still fading. */
const VIEWS = MAX_BLADES * 2;

export function createBlades(ctx: RenderContext): SceneSystem {
  const { assets, camera, env, scene } = ctx;
  const forms = loadForms(assets);
  const views = Array.from({ length: VIEWS }, () => new BladeView(env, forms));
  const clock = new DrawnClock();
  /** Blades that another one has taken in since the last frame. */
  const consumed = new Set<number>();
  let stamp = 0;
  views.forEach((view, i) => {
    view.rehearse(i);
    scene.add(view.mesh);
  });

  const viewOf = (id: number) => {
    for (const view of views) if (view.id === id) return view;
    return undefined;
  };

  return {
    name: 'blades',
    onEvent(event) {
      if (event.type === 'bladeMerged') consumed.add(event.consumedId);
    },
    update(frame, sim) {
      const dt = clock.advance(frame);
      // The first frame is a rehearsal behind the loading screen.
      if (stamp++ === 0) return;
      for (const { id } of sim.blades) {
        const view = viewOf(id);
        if (view) view.seen = stamp;
      }
      for (const view of views) if (view.id !== 0 && view.seen !== stamp) view.release(consumed.has(view.id));
      consumed.clear();
      for (const blade of sim.blades) {
        let view = viewOf(blade.id);
        if (!view) {
          view = views.find((candidate) => !candidate.busy);
          if (!view) continue;
          view.take(blade);
        }
        view.follow(blade, dt, frame.alpha, sim.player.facing, camera.position);
      }
      for (const view of views) {
        if (view.id === 0 && view.busy) view.fade(dt);
        view.mesh.visible = view.busy;
      }
    },
    dispose() {
      for (const view of views) view.dispose();
      for (const shapes of Object.values(forms)) for (const shape of shapes) shape.dispose();
    },
  };
}
