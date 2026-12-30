import { AEGIS } from '../game/config';
import type { Fighter } from './hits';
import { HZ } from './protocol';
import { say, type Saying } from './say';
import { camps, distance, offset, pt } from './shore';
import type { Mob } from './zone';

// Camp indices follow the existing west and east trails. The shrine stands off the direct path.
export const leaders = [2, 6];
export const ambushes = [3, 7];
export const boons = [pt(-60, 16), pt(63, -57)];
export const trigger = 7;
export const trailHint = (i: number): Saying | undefined => leaders.includes(i) ? say('field.leaderFirst') :
  ambushes.includes(i) ? say('field.ambushThere') :
    i === 1 || i === 8 ? say('field.boonNear') : undefined;

/** Identify the original spawn slots by position, including on an older checkpoint. */
export function packRole(m: Mob) {
  if (m.extras || m.child || m.kind !== 'husk') return '';
  if (leaders.some(i => distance(m.home, offset(camps[i], 0, 2.4)) < 0.1)) return 'leader';
  if (ambushes.some(i => [1,2].some(j => distance(m.home, offset(camps[i], j * 1.57, 2.4)) < 0.1))) return 'ambush';
  return '';
}

export function prayer(p: Fighter, t: number) {
  if (p.home || p.dead || p.trip || !p.session) p.blessing = 0;
  if (p.home || p.dead || p.trip || !p.session || p.combat > t ||
    p.input.x || p.input.z || !boons.some(b => distance(p,b) <= 2)) {
    p.prayer = 0;
    return;
  }
  if (p.prayer < HZ && ++p.prayer === HZ && p.blessing <= t) p.blessing = t + 50 * HZ;
}

/** Only the leader of a mob's own camp can cover it. No reward or actor slot is created. */
export class Grounds {
  readonly cover = new Map<string,string>();
  readonly captains = new Set<string>();
  readonly nests = new Map<string,number>();

  bind(pack: Mob[]) {
    this.cover.clear();
    this.captains.clear();
    this.nests.clear();
    for (const m of pack) {
      const role = packRole(m);
      if (role === 'leader') {
        this.captains.add(m.id);
        const c = camps[leaders.find(i => distance(m.home,camps[i]) < 3)!];
        for (const other of pack)
          if (m !== other && !other.extras && !other.child && distance(other.home,c) < 3)
            this.cover.set(other.id,m.id);
      } else if (role === 'ambush') {
        const camp = ambushes.find(i => distance(m.home,camps[i]) < 3)!;
        this.nests.set(m.id,camp);
        // Do not conceal an enemy that was already engaged in a saved world.
        if (m.awake === undefined && (m.target || m.warn || m.hp < m.max || m.born)) m.awake = true;
      }
    }
  }
  guards(m: Mob, mobs: Map<string,Mob>) {
    const id = this.cover.get(m.id);
    const captain = id && mobs.get(id);
    return !!captain && !!captain.hp && captain.anim !== 'spawn' && !m.extras && distance(m,captain) <= AEGIS.reach;
  }
  waiting(m: Mob) {
    return !m.awake && this.nests.has(m.id);
  }
}
