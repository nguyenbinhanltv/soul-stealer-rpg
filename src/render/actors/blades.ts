/** Shows every blade the simulation knows, the ronin's and those of his reflection, and lets the ones it drops fade away. */
import { MathUtils, Vector3 } from 'three';
import { CALLINGS } from '../../game/callings';
import { MAX_BLADES, PLAYER, RIVAL } from '../../game/config';
import type { BladeArchetype, BladeState, EnemyState, SimState } from '../../game/types';
import { answerTo } from '../../game/wounds';
import type { RenderContext, SceneSystem } from '../contracts';
import { HOSTILE_COLOR } from '../palette';
import type { Body, Stage } from '../stage';
import { BladeView, Forms } from './bladeView';
import { DrawnClock } from './clock';
import { bankOf } from './mounted';
import { missingShare } from './rival';
import { Silks } from './silks';

/** Of the ronin, in metres. */
const TALL = 1.75;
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
    private readonly stage: Stage,
  ) {}

  /** `answer` is the family that undoes the enemy in sight, `bank` the tilt of the one that is ridden. */
  show(blades: readonly BladeState[], dt: number, alpha: number, eye: Vector3, wind: Vector3, answer: BladeArchetype | null, veil = 0, bank = 0): void {
    const { consumed, stage, views } = this;
    const { yaw } = stage;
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
        view.take(blade, stage.show(blade, 0));
      }
      view.follow(blade, stage.show(blade, alpha), dt, alpha, yaw, eye, veil, blade.archetype === answer, bank);
    }
    for (const view of views) {
      if (view.id === 0 && view.busy) view.fade(dt);
      view.mesh.visible = view.busy;
      if (view.busy) view.trail(this.silks, dt, yaw, wind, veil);
    }
  }

  /** At once, for whoever carries none: while his model is on its way the clock stands still, and they would hang there without anybody. */
  clear(): void {
    this.consumed.clear();
    for (const view of this.views) {
      view.release(true);
      view.mesh.visible = false;
    }
  }

  private viewOf(id: number): BladeView | undefined {
    for (const view of this.views) if (view.id === id) return view;
    return undefined;
  }
}

const NONE: readonly BladeState[] = [];

const about: EnemyState[] = [];
/** Those who are about to strike: no blade may hide them before it leaves. */
function striking({ enemies }: Readonly<SimState>): readonly Body[] {
  about.length = 0;
  for (const enemy of enemies) if (enemy.anim === 'windup' && enemy.hp > 0) about.push(enemy);
  return about;
}

export function createBlades(ctx: RenderContext): SceneSystem {
  const { assets, camera, env, scene } = ctx;
  const forms = new Forms(assets);
  const silks = new Silks(ctx);
  const own = Array.from({ length: VIEWS }, (_, i) => new BladeView(env, forms, i));
  const fangs = Array.from({ length: RIVAL.blades[1] }, (_, i) => new BladeView(env, forms, i + 0.5, HOSTILE_COLOR));
  const views = [...own, ...fangs];
  const { stages } = ctx;
  const fan = new Fan(own, silks, stages.own);
  const rival = new Fan(fangs, silks, stages.rival);
  const clock = new DrawnClock();
  const wind = new Vector3();
  const bearer = { x: 0, z: 0, facing: 0 };
  const ronin: Body[] = [{ x: 0, y: 0, z: 0, height: TALL, radius: PLAYER.radius }];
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
      const { alpha, foeAlpha, foeDt } = frame;
      const { player } = sim;
      bearer.x = MathUtils.lerp(player.px, player.x, alpha);
      bearer.z = MathUtils.lerp(player.pz, player.z, alpha);
      bearer.facing = player.facing;
      stages.own.update(dt, alpha, bearer, sim.formation.id, sim.blades, camera, striking(sim));
      if (CALLINGS[sim.calling].blades) fan.show(sim.blades, dt, alpha, camera.position, wind, answerTo(sim), 0, bankOf(sim, alpha));
      else fan.clear();
      const host = sim.rival && sim.enemies.find(({ id }) => id === sim.rival?.enemyId);
      const fangs = sim.rival?.blades ?? NONE;
      if (host) {
        Object.assign(ronin[0], { x: bearer.x, z: bearer.z });
        bearer.x = MathUtils.lerp(host.px, host.x, foeAlpha);
        bearer.z = MathUtils.lerp(host.pz, host.z, foeAlpha);
        bearer.facing = host.facing;
        stages.rival.update(foeDt, foeAlpha, bearer, 'peacock', fangs, camera, ronin);
      }
      rival.show(fangs, foeDt, foeAlpha, camera.position, wind, null, host ? missingShare(host, foeAlpha) : 0);
      silks.flush();
    },
    dispose() {
      for (const view of views) view.dispose();
      forms.dispose();
      silks.dispose();
    },
  };
}
