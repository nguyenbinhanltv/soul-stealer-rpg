import { HZ } from '../../src/world/protocol';
import { threatened } from '../../src/world/telegraph';
import type { Fighter } from '../../src/world/hits';
import type { Mob, Zone } from '../../src/world/zone';

/** Work is counted in windows of ten seconds, as at the Demon Gate. docs/mmorpg/expansion-balance.md, section 3. */
const span = 10 * HZ;
export const living = (p: Fighter) => p.session && !p.dead && p.hp > 0;
/** Somebody left standing on a mark or in front of the guardian is waiting, not helping. */
export const idle = (p: Fighter, t: number) => t - p.lastActive > 15 * HZ;
/** Whether he has just turned a blow aside, with a guard or behind a ward. */
export const turned = (p: Fighter, t: number) => p.until > t && (p.anim === 'ward_hit' || (p.anim === 'parry_1' && t - p.guard <= 22));
type Work = { beats: Set<number>; last: number; solved: boolean };

/** Who has done how much in one fight of a private room. */
export class Effort {
  readonly credit = new Map<string, Work>();
  constructor(
    private readonly zone: Zone,
    private readonly start: number,
  ) {}
  record(id: string, solved = false) {
    const t = this.zone.t,
      p = this.zone.people.get(id);
    if (!p || idle(p, t)) return;
    const w = this.credit.get(id) ?? { beats: new Set<number>(), last: 0, solved: false };
    w.beats.add(Math.floor((t - this.start) / span));
    w.last = t;
    w.solved ||= solved;
    this.credit.set(id, w);
  }
  /** Those who have just met this blow in time, with a guard, behind a ward or by a dodge. It is written down for all of them. */
  met(m: Mob) {
    const { t, people } = this.zone,
      met: { id: string; guarded: boolean }[] = [];
    for (const p of people.values()) {
      if (!living(p)) continue;
      const guarded = turned(p, t);
      const escaped = p.immune > t && p.endDash >= t - HZ / 4;
      if (!(guarded && threatened(m, p, true)) && !(escaped && (m.target === p.id || threatened(m, p, true)))) continue;
      this.record(p.id);
      met.push({ id: p.id, guarded });
    }
    return met;
  }
  /** Two windows with a solved mechanic among them, or three in ten of all there were. A single touch at the start is
   * neither. Whoever fell is measured up to that moment only and keeps what was done before. `least` is for a short
   * fight, which may be over in its second window. */
  earned(members: readonly string[], least = 2) {
    const { t } = this.zone,
      windows = (until: number) => Math.floor((until - this.start) / span) + 1;
    return members.filter((id) => {
      const w = this.credit.get(id),
        p = this.zone.people.get(id);
      if (!w || !p || (!p.dead && t - w.last > 45 * HZ)) return false;
      const share = w.solved ? least : Math.max(least, Math.ceil(0.3 * windows(p.dead ? p.dead - 8 * HZ : t)));
      return w.beats.size >= Math.min(share, windows(t));
    });
  }
}
