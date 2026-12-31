import { current, type Hero } from '../../src/world/build';
import { wornFinery } from '../../src/world/market';
import { heritage } from '../../src/world/heritage';
import { enabled } from '../../src/world/journey';
import { ask, isAdept } from '../../src/world/crafts/rules';
import { restsOf, type Zone } from '../../src/world/zone';
import { huntView } from './autoHunt';
import { animals, companionTip, grade, type AnimalRow } from '../../src/world/animals';
import { HZ, pack, type Compact, type Frame, type Effect, type Signal } from '../../src/world/protocol';
import { lookOf } from '../../src/world/looks';
import { camps, distance } from '../../src/world/shore';
import type { Fighter } from '../../src/world/hits';
import { textOf } from '../../src/world/say';

/** A region replaces a hero and never changes one, so each needs to be read only once, and once more when he is lent another calling. */
const worn = new WeakMap<Hero, { calling: Fighter['calling']; look: number }>();
function lookFor({ hero: h, calling }: Fighter) {
  let known = worn.get(h);
  if (known?.calling !== calling || !known) worn.set(h, (known = { calling, look: lookOf(h, calling) }));
  return known.look;
}

/** What a page of version 3 has to know about the slots of its fighter. */
function skillsFor(zone: Zone, p: Fighter): Pick<Frame, 'rests' | 'refused' | 'rings' | 'craft'> {
  const { refused } = p,
    rings = zone.drawn(p.id).map((r) => r.id);
  return {
    rests: restsOf(p, zone.t),
    ...(refused && refused.until > zone.t && { refused: [refused.slot, refused.why] }),
    ...(rings.length && { rings }),
    ...(isAdept(p) && { craft: { ...ask('seen', zone, p), ...(p.craft.still && { still: true }) } }),
  };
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
  /** `skilled`: his page knows of four skills. What he fights with may be borrowed from somebody who does not. */
  frame(zone: Zone, p: Fighter, ack: number, limited = false, early = false, skilled = enabled(p.hero, 'skills')): Frame {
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
    let ambushes: number[] | undefined;
    for (const unit of [...zone.people.values(), ...zone.mobs.values(), ...zone.spectators.values()]) {
      if ('respawn' in unit && !zone.visible(unit)) {
        const i = unit.hp && !unit.awake ? zone.grounds?.nests.get(unit.id) : undefined;
        if (i !== undefined && !ambushes?.includes(i) && distance(p, camps[i]) <= 24) (ambushes ??= []).push(i);
        continue;
      }
      const d = distance(p, unit);
      // The few who share a room never lose sight of each other: only from here does the page know how they are.
      if (d > 64 && !(zone.challenge && 'hero' in unit)) continue;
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
      const packed = pack(unit, 'hero' in unit ? lookFor(unit) : 0);
      if (zone.areaPreview && 'hero' in unit && !zone.opposed) {
        const { charm } = current(unit.hero);
        const weapon = unit.weapon ?? 'reed';
        if (weapon !== 'reed' || charm === 'coal' || charm === 'pearl') {
          packed[13] = unit.calling ?? 'sword';
          packed[14] = weapon;
          if (charm === 'coal' || charm === 'pearl') {
            packed[15] ??= 0;
            packed[16] = charm;
          }
        }
      }
      if (zone.areaPreview && 'respawn' in unit) {
        if (zone.grounds?.captains.has(unit.id)) packed[10] = 'leader';
        else if (zone.guarded(unit)) packed[10] = 'covered';
      }
      // Nobody is taken out of what he is busy with only to flinch: he strikes, lies there or gets up as before.
      const reaction = 'respawn' in unit ? zone.reactions.at(unit, t) : undefined;
      if (reaction && (reaction.anim === 'stagger' || unit.until <= t)) [packed[7], packed[8]] = [reaction.anim, reaction.until];
      // His own page knows it from `craft`, and goes on walking by the pose he is really in.
      const pose = 'hero' in unit && unit !== p ? ask('pose', zone, unit) : undefined;
      if (pose) [packed[7], packed[8]] = [pose.anim, pose.until];
      if (zone.spectators.has(unit.id)) packed[11] = 0;
      // What is worn stands at the end of a row, which gets shorter when it is put away.
      if (full || !old || old.length !== packed.length || packed.some((v, i) => v !== old[i])) {
        const slot = this.slots.get(unit.id) ?? this.cursor++;
        if (!old || [6, 9, 10, 13, 14, 15, 16].some((i) => old[i] !== packed[i])) {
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
    const events = zone.effectsFor(p, this.lastEvent, skilled ? this.slots : undefined);
    this.lastEvent = early ? zone.events.at(-1) : undefined;
    const found =
      stable?.pet && !p.dead && p.combat <= t
        ? companionTip(p.hero, p, zone.area, zone.activeCamps, Date.now(), this.heard(p, zone))
        : undefined;
    const rift = zone.rift?.view(zone, p);
    return {
      op: 'frame',
      tick: t,
      full,
      ack,
      area: zone.area,
      ...(zone.areaPreview && { areaPreview: true }),
      ...(zone.areaPreview && ack && !zone.challenge && !zone.opposed && !p.walk && !p.trip &&
        !p.mounted && (p.input.x || p.input.z) && p.anim === 'run' && t - p.lastInput <= 15 &&
        { walkAge: t - p.lastInput }),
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
      ...(rift && { rift }),
      warden: zone.wardenInfo(p.id),
      auto: p.auto,
      walking: p.walk?.target,
      trip: huntView(zone, p),
      riding: p.mounted || undefined,
      animals: herd.length ? herd : undefined,
      ...(found && { petHint: textOf(found), found }),
      ward:
        p.artState.ward && p.artState.ward.until > t
          ? { x: p.artState.ward.x, z: p.artState.ward.z, left: p.artState.ward.until - t }
          : undefined,
      dead: p.dead ? Math.max(1, p.dead - t) : 0,
      ...(p.dead && p.fallen && { fallen: textOf(p.fallen), fell: p.fallen }),
      combat: p.combat > t,
      guard: p.focus,
      still: Math.max(0, p.still - t),
      turn: p.artState.turn >= t ? p.artState.turn - t + 1 : undefined,
      chase: p.artState.chase >= t && (!zone.areaPreview || zone.canChase(p)) ? p.artState.chase - t + 1 : undefined,
      ...(zone.areaPreview && p.noTargetUntil > t && { noTarget: true as const }),
      ...(zone.areaPreview && p.rebated && p.cast > t && t - p.lastRebate < 45 && { refund: p.rebated }),
      dash: Math.max(0, (p.spare ? p.endDash : p.dash) - t),
      cast: Math.max(0, p.cast - t),
      ...(skilled && skillsFor(zone, p)),
      ...(zone.grounds && !zone.challenge && !zone.opposed && {
        ...(p.blessing > t && { blessing: Math.ceil((p.blessing - t) / HZ) }),
        ...(ambushes && { ambushes }),
      }),
      souls: p.souls,
      shards: zone.gate.shards,
      held: p.train > t,
      online: zone.online,
    };
  }
}
