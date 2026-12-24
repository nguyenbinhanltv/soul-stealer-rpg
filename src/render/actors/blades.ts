/** Shows every blade the simulation knows, the ronin's and those of his reflection, and lets the ones it drops fade away. */
import { Vector3 } from 'three';
import { MAX_BLADES, RIVAL } from '../../game/config';
import type { BladeArchetype, BladeState } from '../../game/types';
import { answerTo } from '../../game/wounds';
import type { RenderContext, SceneSystem } from '../contracts';
import { HOSTILE_COLOR } from '../palette';
import { BladeView, Forms } from './bladeView';
import { DrawnClock } from './clock';
import { bankOf } from './mounted';
import { missingShare } from './rival';
import { Silks } from './silks';

/** A new run replaces the whole fan while the old one is still fading. */
const VIEWS = MAX_BLADES * 2;

/** The bodies of the blades in one fan. */
class Fan {
  /** Blades that another one has taken in since the last frame. */
  readonly consumed = new Set<number>();
  private stamp = 0;

  constructor(
    private readonly views: readonly BladeView[],
    private readonly silks: Silks,
  ) {}

  /** `answer` is the family that undoes the enemy in sight, `bank` the tilt of the one that is ridden. */
  show(blades: readonly BladeState[], dt: number, alpha: number, facing: number, eye: Vector3, wind: Vector3, answer: BladeArchetype | null, veil = 0, bank = 0): void {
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
      view.follow(blade, dt, alpha, facing, eye, veil, blade.archetype === answer, bank);
    }
    for (const view of views) {
      if (view.id === 0 && view.busy) view.fade(dt);
      view.mesh.visible = view.busy;
      if (view.busy) view.trail(this.silks, dt, facing, wind, veil);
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
  const forms = new Forms(assets);
  const silks = new Silks(ctx);
  const own = Array.from({ length: VIEWS }, (_, i) => new BladeView(env, forms, i));
  const fangs = Array.from({ length: RIVAL.blades[1] }, (_, i) => new BladeView(env, forms, i + 0.5, HOSTILE_COLOR));
  const views = [...own, ...fangs];
  const fan = new Fan(own, silks);
  const rival = new Fan(fangs, silks);
  const clock = new DrawnClock();
  const wind = new Vector3();
  let time = 0;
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
        silks.flush();
        return;
      }
      time += dt;
      const { x, y: gust, z } = env.uniforms.uWind.value;
      wind.set(x, 0.5 * gust, z);
      silks.begin(env, time);
      fan.show(sim.blades, dt, frame.alpha, sim.player.facing, camera.position, wind, answerTo(sim), 0, bankOf(sim, frame.alpha));
      const host = sim.rival && sim.enemies.find(({ id }) => id === sim.rival?.enemyId);
      rival.show(sim.rival?.blades ?? NONE, frame.foeDt, frame.foeAlpha, host?.facing ?? 0, camera.position, wind, null, host ? missingShare(host, frame.foeAlpha) : 0);
      silks.flush();
    },
    dispose() {
      for (const view of views) view.dispose();
      forms.dispose();
      silks.dispose();
    },
  };
}
