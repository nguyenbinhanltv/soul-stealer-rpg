import { wornFinery } from '../../src/world/market';
import { heritage } from '../../src/world/heritage';
import { huntView } from './autoHunt';
import { animals, companionTip, grade, type AnimalRow } from '../../src/world/animals';
import { pack, type Compact, type Frame, type Effect, type Signal } from '../../src/world/protocol';
import { lookOf } from '../../src/world/looks';
import type { Hero } from '../../src/world/build';
import { distance } from '../../src/world/shore';
import type { Fighter } from '../../src/world/hits';
import type { Zone } from '../../src/world/zone';

/** A region replaces a hero and never changes one, so each needs to be read only once. */
const worn = new WeakMap<Hero, number>();
function lookFor(h: Hero) {
  let look = worn.get(h);
  if (look === undefined) worn.set(h, (look = lookOf(h)));
  return look;
}

export class Interest {
  /** The last call from the party, until the tick it is forgotten. */
  call?: Signal & { until: number };
  private previous = new Map<string, Compact>();
  private slots = new Map<string, number>();
  private cursor = 0;
  private frameCount = 0;
  private lastEvent?: Effect;
  clear() {
    this.previous.clear();
    this.slots.clear();
    this.cursor = 0;
  }
  private heard(p: Fighter, zone: Zone) {
    // Whoever stands beside the caller has been found.
    if (this.call && (this.call.until <= zone.t || (this.call.area === zone.area && distance(p, this.call) < 6)))
      this.call = undefined;
    return this.call;
  }
  frame(zone: Zone, p: Fighter, ack: number, limited = false, early = false): Frame {
    const t = zone.t,
      full = !this.previous.size || (!early && ++this.frameCount % 30 === 0);
    if (full) this.clear();
    const actors: Compact[] = [],
      removed: number[] = [],
      slots: number[] = [],
      motion: Frame['motion'] = [];
    const seen = new Set<string>();
    const herd: AnimalRow[] = [],
      stable = animals(p.hero);
    const aimed: string[] = [];
    for (const unit of [...zone.people.values(), ...zone.mobs.values(), ...zone.spectators.values()]) {
      if ('respawn' in unit && !zone.visible(unit)) continue;
      const d = distance(p, unit);
      if (d > 64) continue;
      if ('target' in unit && unit.kind === 'wisp' && unit.warn > t && unit.target === p.id) aimed.push(unit.id);
      if (stable && 'hero' in unit && unit.hp > 0 && d <= 24) {
        const s = animals(unit.hero);
        if (s) {
          const pet = (unit === p || !stable.hideOthers) && !limited ? s.pet : null;
          const ride = unit.mounted ? s.mount : null;
          if (ride || pet)
            herd.push([
              unit.id,
              ride ?? null,
              pet ?? null,
              ride ? grade(s, ride) : 0,
              (heritage(unit.hero)?.keeps.includes(2) ? 2 : (unit.hero.journey?.story.choices[2] ?? 0)) |
                (wornFinery(unit.hero, 2) ? 4 : 0),
            ]);
        }
      }
      seen.add(unit.id);
      const old = this.previous.get(unit.id);
      if (!full && old && d > 32 && this.frameCount % (limited ? 6 : 3) !== 0 && !unit.warn) continue;
      const packed = pack(unit, 'hero' in unit ? lookFor(unit.hero) : 0);
      if (zone.spectators.has(unit.id)) packed[11] = 0;
      // What is worn stands at the end of a row, which gets shorter when it is put away.
      if (full || !old || old.length !== packed.length || packed.some((v, i) => v !== old[i])) {
        const slot = this.slots.get(unit.id) ?? this.cursor++;
        if (!old || [6, 9, 10, 13, 14, 15].some((i) => old[i] !== packed[i])) {
          this.slots.set(unit.id, slot);
          slots.push(slot);
          actors.push(packed);
        } else motion.push([slot, packed[2], packed[3], packed[4], packed[5], packed[7], packed[8], packed[11], packed[12]]);
        this.previous.set(unit.id, packed);
      }
    }
    for (const id of this.previous.keys())
      if (!seen.has(id)) {
        removed.push(this.slots.get(id)!);
        this.previous.delete(id);
        this.slots.delete(id);
      }
    const trees = zone.stalks.flatMap((s, index) =>
      s.back > t ? [{ index, angle: s.angle, time: s.lands - t, hostile: s.owner ? undefined : (true as const) }] : [],
    );
    const events = zone.effectsFor(p, this.lastEvent);
    this.lastEvent = early ? zone.events.at(-1) : undefined;
    return {
      op: 'frame',
      tick: t,
      full,
      ack,
      area: zone.area,
      winter: zone.winter,
      iceOpen: zone.iceOpen || p.hero.quests.includes('lake'),
      camps: zone.activeCamps,
      campWait: zone.campWait,
      actors,
      removed,
      slots,
      motion,
      trees,
      events,
      transit: Math.round(p.latency),
      poise: p.poise < p.stats.poise ? Math.round((100 * p.poise) / p.stats.poise) : undefined,
      aimed: aimed.length ? aimed : undefined,
      gate: zone.gateInfo(p.id),
      warden: zone.wardenInfo(p.id),
      auto: p.auto,
      walking: p.walk?.target,
      trip: huntView(zone, p),
      riding: p.mounted || undefined,
      animals: herd.length ? herd : undefined,
      petHint:
        stable?.pet && !p.dead && p.combat <= t
          ? companionTip(p.hero, p, zone.area, zone.activeCamps, Date.now(), this.heard(p, zone))
          : undefined,
      ward:
        p.artState.ward && p.artState.ward.until > t
          ? { x: p.artState.ward.x, z: p.artState.ward.z, left: p.artState.ward.until - t }
          : undefined,
      dead: p.dead ? Math.max(1, p.dead - t) : 0,
      combat: p.combat > t,
      guard: p.focus,
      still: Math.max(0, p.still - t),
      turn: p.artState.turn >= t ? p.artState.turn - t + 1 : undefined,
      chase: p.artState.chase >= t ? p.artState.chase - t + 1 : undefined,
      dash: Math.max(0, p.dash - t),
      cast: Math.max(0, p.cast - t),
      souls: p.souls,
      shards: zone.gate.shards,
      held: p.train > t,
      online: zone.online,
    };
  }
}
