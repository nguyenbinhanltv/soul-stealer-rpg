/**
 * With which of its blows somebody has felled him. The rules only say who it was, so this looks at what the fight still shows in that
 * tick: a shot that has ended on him, a ring that runs through him, or what they were doing. If that leaves a doubt it says no more than who.
 */
import type { AttackId, Bane, EnemyKind, GameEvent, ProjectileState, SimState } from '../game/types';

/** Whoever has more than one blow that has to be met in a way of its own. A blow that is not in here goes by whose it is. */
const BLOWS = {
  warden: { cleave: 'wardenCleave', leap: 'wardenLeap', ring: 'wardenLeap', barrage: 'wardenFire', shot: 'wardenFire', art: 'wardenArt' },
  rival: { cut: 'rivalCut', iai: 'rivalRush', swarm: 'rivalBlades', reap: 'rivalBlades', art: 'rivalShadows' },
  dragon: { bite: 'dragonBite', breach: 'dragonLeap', ring: 'dragonLeap', coil: 'dragonCoil', jets: 'dragonJets', art: 'dragonFlood' },
  giant: { palm: 'giantPalm', ring: 'giantPalm', dig: 'giantClaws', sweep: 'giantArm', clap: 'giantClap', gnaw: 'giantJaws', shot: 'giantSkulls', art: 'giantCage' },
  fox: { pounce: 'foxLeap', lash: 'foxTails', shot: 'foxFires', maze: 'foxMaze' },
} as const satisfies Partial<Record<EnemyKind, Partial<Record<AttackId | 'ring' | 'shot', string>>>>;

type Named = typeof BLOWS;
export type Blow = Bane | { [K in keyof Named]: Named[K][keyof Named[K]] }[keyof Named];

export const ALL_BLOWS: ReadonlySet<Blow> = new Set(Object.values(BLOWS).flatMap((own) => Object.values(own) as Blow[]));

const SPITS: Record<ProjectileState['kind'], EnemyKind> = { wisp: 'wisp', lantern: 'warden', skull: 'giant', foxfire: 'fox' };
/** Metres from the middle of him within which a shot has met him, and a ring may be off. */
const NEAR = { shot: 1.3, ring: 0.2 };

type Fight = Pick<SimState, 'enemies' | 'player' | 'shockwaves'>;

function meansOf(by: EnemyKind, { enemies, player, shockwaves }: Fight, events: readonly GameEvent[]): readonly string[] {
  const away = ({ x, z }: { x: number; z: number }) => Math.hypot(x - player.x, z - player.z);
  if (events.some((event) => event.type === 'projectileEnd' && SPITS[event.kind] === by && away(event) < NEAR.shot)) return ['shot'];
  const doing = enemies.flatMap(({ kind, attack, anim }) => (kind === by && attack && anim !== 'windup' ? [attack as string] : []));
  // It may run on while they are at something else already. Then there is no telling.
  return shockwaves.some((ring) => ring.hostile && Math.abs(away(ring) - ring.radius) < ring.width / 2 + NEAR.ring) ? [...doing, 'ring'] : doing;
}

/** Of the tick in which he falls, before anybody goes on to something else. Null as long as he stands. */
export function blowIn(events: readonly GameEvent[], fight: Fight): Blow | null {
  if (!events.some(({ type }) => type === 'playerDeath')) return null;
  const last = events.findLast((event) => event.type === 'playerHit' || event.type === 'drain');
  if (last?.type !== 'playerHit' && last?.type !== 'drain') return null;
  const { by } = last;
  if (!(by in BLOWS)) return by;
  const own: Partial<Record<string, Blow>> = BLOWS[by as keyof Named];
  const found = new Set(meansOf(by as EnemyKind, fight, events).map((means) => own[means]));
  const [only] = found;
  return found.size === 1 && only ? only : by;
}
