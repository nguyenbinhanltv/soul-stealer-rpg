/** Gives every enemy a body from a pool built up front, and lights the pond when the warden strikes. */
import { Color, Vector3, type MeshStandardMaterial, type SkinnedMesh } from 'three';
import { isWading } from '../../game/ice';
import type { AttackId, EnemyKind, EnemyState } from '../../game/types';
import type { RenderContext, SceneSystem } from '../contracts';
import { HOSTILE_COLOR } from '../palette';
import { cuts } from '../bladed';
import { Severed } from '../severed';
import type { Shape } from './body';
import { flags } from '../../flags';
import { Banners } from './banners';
import { Crests } from './crests';
import { EnemyView, Species, type CrowdKind } from './enemyView';
import { bears } from './hides';

/** The most of each kind the waves can put on the field at once. */
const POOL: Record<CrowdKind, number> = { husk: 20, wisp: 9, kasa: 7, toad: 4, spider: 3, mada: 3, brute: 6, warden: 1 };
/** How many of them can fall in two at the same time. */
const HALVED: Record<CrowdKind, number> = { husk: 5, wisp: 2, kasa: 3, toad: 1, spider: 1, mada: 0, brute: 2, warden: 1 };

/** The fire in the warden's lantern, before and after he loses his temper. */
const AMBER = new Color('#ff8a1c');
const RAGE = new Color('#ff0a14');

/** Light thrown by the warden's lantern as each attack lands: strength and seconds. */
const LAMPLIGHT: Partial<Record<AttackId, readonly [number, number]>> = {
  cleave: [1.7, 0.45],
  leap: [1.6, 0.5],
  barrage: [1.2, 1.1],
  summon: [1.9, 0.8],
  roar: [2.8, 1.5],
};
const LAMP_REACH = 8;

/** Bodies for these kinds, and no others. `warden` is his, which his soul wears as well. */
export function createEnemies(ctx: RenderContext, kinds: readonly CrowdKind[], warden?: Shape): SceneSystem {
  const { env, scene } = ctx;
  const species = {} as Record<CrowdKind, Species>;
  const isMine = (kind: EnemyKind): kind is CrowdKind => kind in species;
  const all: EnemyView[] = [];
  const idle = {} as Record<CrowdKind, EnemyView[]>;
  const active: EnemyView[] = [];
  const views = new Map<number, EnemyView>();
  const skins = new Map<EnemyView, MeshStandardMaterial>();
  const lantern = new Color();
  const at = new Vector3();
  let crests: Crests | undefined;
  // Whoever is made for one lord alone needs none.
  const banners = flags.banner && kinds.length > 1 ? new Banners(ctx) : undefined;
  const severed = new Severed();
  let stamp = 0;
  let rage = 0;
  let frames = 0;

  const build = (kind: CrowdKind) => {
    const view = new EnemyView(ctx, species[kind]);
    all.push(view);
    const body = view.model.children.find((o): o is SkinnedMesh => 'isSkinnedMesh' in o);
    if (body) skins.set(view, body.material as MeshStandardMaterial);
    return view;
  };
  for (const kind of kinds) {
    species[kind] = new Species(ctx, kind, HALVED[kind], kind === 'warden' ? warden : undefined);
    idle[kind] = Array.from({ length: POOL[kind] }, () => build(kind));
    // Materials and geometry are shared per species. Warm one representative
    // without uploading a unique bone texture for every unused copy.
    const view = idle[kind][0];
    view.rehearse();
    view.model.scale.setScalar(1e-4);
    scene.add(view.model);
  }

  const take = (enemy: EnemyState, kind: CrowdKind) => {
    const view = idle[kind].pop() ?? build(kind);
    if (frames === 1) view.leave(); // release any rehearsal halves before a direct jump to a boss
    view.take(enemy);
    views.set(enemy.id, view);
    active.push(view);
    scene.add(view.model);
    return view;
  };

  /** Bodies whose enemy has left the simulation go back to the pool, and out of the scene to save the walk over their bones. */
  const collect = (enemies: readonly EnemyState[]) => {
    stamp++;
    for (const { id, workshopRole } of enemies) {
      if (workshopRole) continue;
      const view = views.get(id);
      if (view) view.seen = stamp;
    }
    for (let i = active.length - 1; i >= 0; i--) {
      const view = active[i];
      if (view.seen === stamp) continue;
      scene.remove(view.model);
      views.delete(view.id);
      view.leave();
      idle[view.species.kind].push(view);
      active[i] = active[active.length - 1];
      active.pop();
    }
  };

  return {
    name: 'enemies',
    onEvent(event, sim) {
      const cut = severed.read(event, !cuts(sim));
      if (cut) views.get(cut.enemyId)?.sever(cut, sim.enemies.find(({ id }) => id === cut.enemyId)?.height ?? 1);
      if (event.type !== 'enemyAttack') return;
      const light = LAMPLIGHT[event.attack];
      const view = views.get(event.enemyId);
      if (!light || !view) return;
      view.locate('socket_lantern', at);
      env.flash(at.x, at.y, at.z, lantern, light[0], light[1], LAMP_REACH);
    },
    update(frame, sim) {
      // The first frame drew every body behind the loading screen; from the second on only those in use are in the scene.
      if (frames++ === 1) for (const kind of kinds) {
        for (const view of idle[kind]) {
          view.leave();
          scene.remove(view.model);
        }
      }
      collect(sim.enemies);
      crests?.begin();
      if (frames > 1) banners?.begin();
      rage += ((sim.boss?.phase === 2 ? 1 : 0) - rage) * (1 - Math.exp(-3 * frame.simDt));
      lantern.copy(AMBER).lerp(env.palette.lantern, 0.22).lerp(RAGE, rage * 0.97);
      for (const enemy of sim.enemies) {
        if (enemy.workshopRole || !isMine(enemy.kind)) continue;
        const view = views.get(enemy.id) ?? take(enemy, enemy.kind);
        const { camera, quality } = ctx;
        let cadence = 0;
        if (quality.level !== 'high' && enemy.kind !== 'warden' && !enemy.trait &&
            (enemy.anim === 'idle' || (enemy.anim === 'move' && enemy.animDuration === 0)) &&
            !enemy.flash && enemy.id !== sim.lockId && enemy.id !== sim.player.threatId) {
          const distance = at.set(enemy.x, enemy.y, enemy.z).distanceTo(camera.position);
          const share = enemy.height * camera.projectionMatrix.elements[5] / (2 * Math.max(1, distance));
          if (share < (quality.level === 'low' ? .12 : .08)) cadence = quality.level === 'low' ? 1/20 : 1/30;
        }
        view.show(enemy, frame, enemy.kind === 'warden' ? lantern : HOSTILE_COLOR, isWading(sim, enemy), cadence);
        if (flags.savage) bears(skins.get(view)!, enemy, env.uniforms.uTime.value);
        if (env.accents && enemy.trait && enemy.kind !== 'warden') (crests ??= new Crests(ctx)).add(view, enemy);
        if (enemy.trait) banners?.add(view, enemy);
      }
      crests?.flush();
      banners?.flush();
    },
    dispose() {
      crests?.dispose();
      banners?.dispose();
      for (const view of all) view.dispose();
      for (const kind of kinds) species[kind].dispose();
    },
  };
}
