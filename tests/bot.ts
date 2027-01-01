/**
 * A player made of code. It plays like a person with a certain skill: it sees
 * threats late, misses some of them, keeps moving, and uses its blades. The
 * tests use it to check the rules on thousands of ticks and to judge balance.
 */
import { isBonded } from '../src/game/bonds';
import { CALLINGS } from '../src/game/callings';
import { ARENA, ARMY, BELL, BOUND, CRESCENT, DRAGON, ELITE, FERRY, FOX, GATE, GIANT, GIFTS, GROVE, HUYEN_NGUYET, ICE, LANTERNS, LAST, LEVIN, MAX_BLADES, MAX_BLESSING, MYRIAD, OBSTACLES, OFFER, ORDEAL, PARRY, PLAYER, POINT, RIVAL, SLASH, SPIDER, STILL, TICK, TOAD, TOLL, WIND } from '../src/game/config';
import { FIST } from '../src/game/fistTable';
import { SEAL } from '../src/game/sealTable';
import { beforeBillow, besideGap } from '../src/game/hazards';
import { isSunken } from '../src/game/enemies/common';
import { isBarred } from '../src/game/enemies/gate';
import { isBare, isWithinFlash } from '../src/game/issen';
import { isSitting } from '../src/game/maze';
import { SKY } from '../src/game/parry';
import { Rng } from '../src/game/rng';
import { createSim } from '../src/game/sim';
import { recorded } from '../src/game/tape';
import type { ArmsId, BillowState, BiomeId, BladePhase, BlessingId, CallingId, DenState, EnemyState, FormationId, GameEvent, LotusState, OathId, PlayerInput, Sim, SimState, TelegraphState } from '../src/game/types';
import type { Shockwave } from '../src/game/world';

export const IDLE: PlayerInput = {
  moveX: 0,
  moveZ: 0,
  slash: false,
  dash: false,
  dashHeld: false,
  volley: false,
  volleyHeld: false,
  myriad: false,
  wheel: false,
  formation: false,
  cycleTarget: false,
  thrust: false,
  chain: false,
  toggleAuto: false,
};

export interface Skill {
  /** Average seconds between a threat appearing and the bot acting on it. */
  reaction: number;
  /** Share of threats it notices at all. */
  awareness: number;
}

/** Share of the fire and the blows it notices that it would rather meet with its sword than dodge. */
const NERVE = 0.5;
/** How often it takes an oath it is offered. */
const DARING = 0.5;
/** With somebody to point at, and nobody closer than this, one who sees everything points this often. */
const ELBOW_ROOM = 2.5;
const POINTS = 0.6;
/** How often one who sees everything finds the fox in the pond. */
const READS = 0.7;
/** The great bell is worth a walk this long, in metres. */
const BELL_WORTH = 9;

/** Someone who understands the game but does not play it perfectly. */
export const SENSIBLE: Skill = { reaction: 0.26, awareness: 0.8 };

interface Threat {
  heeded: boolean;
  /** Simulation time from which the bot reacts to it. */
  from: number;
}

/** Someone to go for: a ghost under water cannot be struck, and is only waited for. */
const isUp = (enemy: EnemyState) => enemy.anim !== 'death' && enemy.anim !== 'spawn' && !isSunken(enemy);

/** Metres on either side of the middle of their way that it leaves to the soldiers of the night. */
const LANE = 2;

export class Bot {
  protected readonly rng: Rng;
  protected readonly skill: Skill;
  private readonly formation: FormationId;
  private readonly threats = new Map<number, Threat>();
  private readonly nerve = new Map<number, boolean>();
  /** Seconds before a blow at which it will strike, or less than nothing once it has. */
  private readonly moments = new Map<number, number>();
  protected readonly input: PlayerInput = { ...IDLE };
  private circling: 1 | -1 = 1;
  private circleLeft = 0;
  private volleyWait = 0;
  /** Seconds he still holds on to the volley, to mark a foe for every blade. */
  private pointLeft = 0;
  /** Which lotus it goes for, as a share of the row; it takes some time to read what they hold. */
  private taste = -1;
  /** Whether it swears when it is asked. */
  private daring = false;
  /** Whom it has seen reel, and when it will have made up its mind to dash at them. */
  protected opening: Threat & { id: number } = { id: 0, heeded: false, from: 0 };
  private readLeft = 0;
  /** The ghost that has him, and when it will have found out what to do about it. */
  private grip = { id: 0, from: 0 };
  /** In a maze: whether it looks into the pond, or trusts its luck, and when it will have made up its mind. */
  private hunch: { reads: boolean; from: number } | null = null;
  /** Simulation time until which it holds on to a dash, to ride a blade. */
  private rideUntil = 0;
  /** Whether it has noticed that the bell has its voice back, and when it will go for it. */
  private bell = { heard: false, from: -1 };
  /** Seconds until it raises its hand, once that is worth it. */
  private callWait = 0;
  /** Simulation time from which it stands still, while the dead are looking. */
  private gaze: number | null = null;

  /** A gift that it takes whenever it is there. Without one it has no favourites, so the balance is that of any three. */
  favourite?: BlessingId;

  /** It takes up one formation and stays in it. */
  constructor(seed: number, skill: Skill = SENSIBLE, formation: FormationId = 'peacock') {
    this.rng = new Rng(seed ^ 0x5bd1e995);
    this.skill = skill;
    this.formation = formation;
  }

  decide(state: SimState): PlayerInput {
    const { input } = this;
    Object.assign(input, IDLE);
    if (!this.seek(state)) this.fight(state);
    this.pounce(state);
    this.ring(state);
    this.climbOut(state);
    this.giveWay(state);
    this.evade(state);
    this.struggle(state);
    this.command(state);
    this.call(state);
    this.mount(state);
    this.freeze(state);
    if (state.workshop?.site) this.readWorkshop(state);
    return input;
  }

  /** React only to visible warnings. A bot can miss one just as it can miss a spear or bolt. */
  private readWorkshop({workshop:s, player:p}:SimState):void {
    if (!s) return;
    const lead = Math.ceil(this.skill.reaction*60);
    const cast = s.casts.find(c=>s.clock-c.born>=lead && (c.id*37%100)/100<this.skill.awareness);
    if (cast) {
      const left=cast.due-s.clock;
      if (cast.move==='answer' && cast.locked) {
        const dx=5.5*Math.sin(cast.angle)-p.x, dz=5.5*Math.cos(cast.angle)-p.z;
        const d=Math.hypot(dx,dz);
        if(d<1.1) {this.input.moveX=this.input.moveZ=0;this.input.dash=false;return;}
        if(d<left*.10+4) {
          this.steer(dx,dz);
          this.input.dash=d>6 && left>15;
          return;
        }
      }
      if (cast.move==='rail' && !cast.locked && !cast.branch) {
        const side = (s.blocked===2 || (!s.blocked && p.x<0)) ? -1:1;
        this.steer(side*4-p.x,3-p.z);
        return;
      }
      if (cast.move==='ink' && left>21 && Math.abs(p.z-4)<3) {
        this.steer((p.x<0?-4:4)-p.x,4-p.z);
        return;
      }
      if (left<10 && cast.move!=='salvo' && cast.move!=='peg') this.input.dash=true;
    }
    for(const b of s.shards) {
      const dz=b.z-p.z,dx=b.x-p.x;
      if(dx*b.vx+dz*b.vz<0 && Math.hypot(dx,dz)<1.9 && this.skill.awareness>.55) {
        this.steer(-b.vz,b.vx);
        this.input.dash=true;
        break;
      }
    }
  }

  /** Out of a hole in the ice before it closes, by the nearest edge. */
  private climbOut({ holes, player }: SimState): void {
    const hole = holes.find(({ radius, x, z }) => Math.hypot(player.x - x, player.z - z) < radius + 0.3);
    if (!hole || hole.age < this.skill.reaction || !this.rng.chance(this.skill.awareness)) return;
    const [dx, dz] = [player.x - hole.x, player.z - hole.z];
    const far = Math.hypot(dx, dz) || 1;
    this.steer(dx / far, far > 0.01 ? dz / far : 1);
  }

  /** Out of the way of the soldiers of the night, by the shorter way. */
  private giveWay({ army, player }: SimState): void {
    if (!army || army.waits > 0 || army.gazes >= 0) return;
    const [x, z] = [Math.sin(army.heading), Math.cos(army.heading)];
    const behind = army.at - (player.x * x + player.z * z);
    const aside = player.x * z - player.z * x;
    const last = ARMY.column[ARMY.column.length - 1].behind;
    if (Math.abs(aside) > LANE || behind < -LANE * 1.5 || behind > last + 1) return;
    const way = aside < 0 ? -1 : 1;
    this.steer(z * way, -x * way);
  }

  /** The gong has sounded. Most stand still at once, some a moment too late, and some have not heard of it. */
  private freeze({ army, time }: SimState): void {
    if (!army || army.gazes < 0) {
      this.gaze = null;
      return;
    }
    this.gaze ??= time + (this.rng.chance(this.skill.awareness) ? 0 : this.skill.reaction * this.rng.range(1, 3));
    if (time < this.gaze) return;
    Object.assign(this.input, { moveX: 0, moveZ: 0, dash: false, dashHeld: false, slash: false });
  }

  /** Notices a threat once, and decides then whether to do something about it. */
  private heeds(id: number, state: SimState): boolean {
    let threat = this.threats.get(id);
    if (!threat) {
      threat = {
        heeded: this.rng.chance(this.skill.awareness),
        from: state.time + this.skill.reaction * this.rng.range(0.7, 1.4),
      };
      this.threats.set(id, threat);
    }
    return threat.heeded && state.time >= threat.from;
  }

  protected steer(x: number, z: number): void {
    const size = Math.hypot(x, z);
    this.input.moveX = size > 0 ? x / size : 0;
    this.input.moveZ = size > 0 ? z / size : 0;
  }

  /** As long as several foxes sit there it goes for one of them. Returns whether there are any. */
  private seek({ fox, player, time }: SimState): boolean {
    const maze = fox?.maze;
    const sitting = maze?.dens.filter((den) => isSitting(maze, den)) ?? [];
    if (!maze || sitting.length === 0) {
      this.hunch = null;
      return false;
    }
    this.hunch ??= { reads: this.rng.chance(this.skill.awareness * READS), from: time + this.skill.reaction * this.rng.range(3, 6) };
    if (time < this.hunch.from) return true;
    const near = (den: DenState) => Math.hypot(den.x - player.x, den.z - player.z);
    const goal = (this.hunch.reads && sitting.find(({ real }) => real)) || sitting.reduce((a, b) => (near(a) <= near(b) ? a : b));
    if (near(goal) > SLASH.triggerRange * 0.9) this.steer(goal.x - player.x, goal.z - player.z);
    else this.input.slash = true;
    return true;
  }

  /** How far it stays from whoever is nearest. Inside the wheel the thick of it is the place to be. */
  protected keeps({ volley }: SimState, wounded: boolean, crowd: number): number {
    return volley.phase === 'wheel' ? 0.8 : wounded || crowd >= 4 ? 4 : SLASH.triggerRange * 0.75;
  }

  /** Stays at the edge of slashing range of the nearest enemy and circles it. */
  protected fight(state: SimState): void {
    const { player, enemies } = state;
    this.circleLeft -= TICK;
    if (this.circleLeft <= 0) {
      this.circling = this.rng.sign();
      this.circleLeft = this.rng.range(1.2, 3);
    }
    let nearest: EnemyState | null = null;
    let gap = Infinity;
    let least = Infinity;
    let crowd = 0;
    for (const enemy of enemies) {
      if (!isUp(enemy)) continue;
      const distance = Math.hypot(enemy.x - player.x, enemy.z - player.z) - enemy.radius;
      if (distance < 2.2) crowd++;
      // It turns to a gate when the doors open, and leaves it alone while they are shut.
      const cost = distance + (enemy.kind !== 'gate' ? 0 : isBarred(enemy) ? 7 : -2.5);
      if (cost >= least) continue;
      nearest = enemy;
      least = cost;
      gap = distance;
    }
    if (!state.offer) this.taste = -1;
    if (!nearest && state.offer) {
      this.choose(state, state.offer.lotuses);
      return;
    }
    if (!nearest) {
      if (Math.hypot(player.x, player.z) > 2) this.steer(-player.x, -player.z);
      return;
    }
    const dx = (nearest.x - player.x) / (gap + nearest.radius);
    const dz = (nearest.z - player.z) / (gap + nearest.radius);
    const wanted = this.keeps(state, player.hp < player.maxHp * 0.35, crowd);
    const inwards = Math.max(-1, Math.min(1, (gap - wanted) * 0.8));
    // Near the rim, drift back to the middle rather than being pinned.
    const rim = Math.hypot(player.x, player.z) / ARENA.radius;
    const home = rim > 0.75 ? 0.8 : 0;
    // During an eclipse it fights its way to the light.
    const { omen } = state;
    const lamp = omen?.id === 'eclipse' && !omen.lit ? LANTERNS[omen.lantern] : null;
    const towards = lamp ? 0.6 / Math.hypot(lamp.x - player.x, lamp.z - player.z) : 0;
    this.steer(
      dx * inwards + dz * this.circling * 0.7 - (player.x / ARENA.radius) * home + (lamp ? (lamp.x - player.x) * towards : 0),
      dz * inwards - dx * this.circling * 0.7 - (player.z / ARENA.radius) * home + (lamp ? (lamp.z - player.z) * towards : 0),
    );
  }

  /** Goes for whoever reels, if it sees that in time. */
  protected pounce({ enemies, player, time }: SimState): void {
    const prey = enemies.find((enemy) => isBare(enemy) && isWithinFlash(player, enemy));
    if (!prey) {
      this.opening.id = 0;
      return;
    }
    if (this.opening.id !== prey.id) {
      this.opening = { id: prey.id, heeded: this.rng.chance(this.skill.awareness), from: time + this.skill.reaction * this.rng.range(0.9, 1.8) };
    }
    if (!this.opening.heeded || time < this.opening.from || player.dashCooldownLeft > 0) return;
    this.steer(prey.x - player.x, prey.z - player.z);
    this.input.dash = true;
  }

  /** Runs into the great bell when it is full and there are enough of them to hear it, as long as it is not too far away. */
  private ring({ toll, enemies, boss, player, time }: SimState): void {
    const crowd = enemies.filter(isUp).length;
    if (toll.charge < 1 || (crowd < 5 && !boss)) {
      this.bell.from = -1;
      return;
    }
    if (this.bell.from < 0) this.bell = { heard: this.rng.chance(this.skill.awareness), from: time + this.rng.range(0.5, 3) + this.skill.reaction * 4 };
    const dx = TOLL.x - player.x;
    const dz = TOLL.z - player.z;
    const gap = Math.hypot(dx, dz) - TOLL.radius;
    if (!this.bell.heard || time < this.bell.from || gap > BELL_WORTH) return;
    this.steer(dx, dz);
    if (gap < 4 && player.dashCooldownLeft === 0) this.input.dash = true;
    else if (gap < SLASH.triggerRange * 0.8) this.input.slash = true;
  }

  /** Hands have him by the legs. Nobody misses that, but some need a moment to remember the way out. */
  private struggle({ enemies, player, time }: SimState): void {
    const { heldBy } = player;
    if (heldBy !== this.grip.id) this.grip = { id: heldBy, from: time + this.skill.reaction * this.rng.range(1, 2) + (this.rng.chance(this.skill.awareness) ? 0 : 0.9) };
    const ghost = heldBy === 0 ? undefined : enemies.find(({ id }) => id === heldBy);
    if (!ghost || time < this.grip.from || player.dashCooldownLeft > 0) return;
    this.steer(player.x - ghost.x, player.z - ghost.z);
    this.input.dash = true;
  }

  /** Holds on to a dash that leads out of a crowd, or while it is hurt, and lets go once somebody stands ahead of the blade. */
  protected mount({ player, enemies, time }: SimState): void {
    const { input } = this;
    if (input.dash && player.dashCooldownLeft === 0) {
      const near = enemies.filter((enemy) => isUp(enemy) && Math.hypot(enemy.x - player.x, enemy.z - player.z) < 4.5).length;
      const wants = near >= 3 || player.hp < player.maxHp * 0.35;
      this.rideUntil = wants && this.rng.chance(this.skill.awareness) ? time + PLAYER.dashDuration + this.rng.range(0.5, 1.9) : 0;
    }
    if (player.action !== 'ride' && player.action !== 'dash') return;
    input.dashHeld = time < this.rideUntil;
    if (player.action !== 'ride' || player.actionTime < 0.45) return;
    const speed = Math.hypot(player.vx, player.vz) || 1;
    const target = enemies.some((enemy) => {
      const dx = enemy.x - player.x;
      const dz = enemy.z - player.z;
      const ahead = (dx * player.vx + dz * player.vz) / speed;
      return isUp(enemy) && ahead > 2 && ahead < 9 && Math.abs(dx * player.vz - dz * player.vx) / speed < 0.8;
    });
    if (target) input.dashHeld = false;
  }

  /** The ten thousand swords are for a boss, a crowd, or the last moment. */
  protected call({ intent, player, enemies, boss }: SimState): void {
    if (!intent.ready) {
      this.callWait = this.rng.range(0.3, 1.2) + this.skill.reaction * 4;
      return;
    }
    const near = enemies.filter((enemy) => isUp(enemy) && Math.hypot(enemy.x - player.x, enemy.z - player.z) < 10);
    const lord = near.some(({ id, hp, maxHp }) => id === boss?.enemyId && hp > maxHp * 0.1);
    if (!lord && near.length < (player.hp < player.maxHp * 0.4 ? 2 : 7)) return;
    this.callWait -= TICK;
    if (this.callWait <= 0) this.input.myriad = true;
  }

  private choose({ player, offer }: SimState, lotuses: readonly LotusState[]): void {
    if (this.taste < 0) {
      this.taste = this.rng.next();
      this.daring = this.rng.chance(DARING);
      this.readLeft = this.rng.range(1, 3.5);
    }
    this.readLeft -= TICK;
    if (this.readLeft > 0) return;
    const loved = this.favourite && lotuses.find(({ blessing }) => blessing === this.favourite);
    const { x, z } = loved || (this.daring && offer?.oath) || lotuses[Math.floor(this.taste * lotuses.length)];
    if (Math.hypot(x - player.x, z - player.z) > OFFER.radius * 0.5) this.steer(x - player.x, z - player.z);
  }

  private evade(state: SimState): void {
    for (const bolt of state.projectiles) {
      // Bolts fired together are seen as one pattern. Negative, so as not to clash with ids.
      const pattern = -1 - Math.round((state.time - bolt.age) / TICK);
      if (!this.heeds(pattern, state)) continue;
      if (this.duels(pattern)) this.sendBack(state, bolt);
      else this.sidestep(state, bolt);
    }
    for (const warning of state.telegraphs) {
      if (!this.heeds(warning.id, state)) continue;
      if (this.isCaged(state, warning)) {
        this.breakOut(state, warning);
        continue;
      }
      if (this.canMeet(state, warning) && this.duels(warning.id)) this.meet(state, warning);
      else this.leave(state, warning);
    }
    for (const ring of state.shockwaves) {
      if (!ring.hostile || !this.heeds(ring.id, state)) continue;
      const dx = ring.x - state.player.x;
      const dz = ring.z - state.player.z;
      const gap = Math.hypot(dx, dz) - ring.radius;
      if (gap < 0 || gap > 1.5) continue;
      this.steer(dx, dz);
      this.input.dash = true;
    }
    let first: BillowState | null = null;
    for (const wall of state.billows) {
      const ahead = beforeBillow(wall, state.player.x, state.player.z);
      if (wall.spent || ahead < 0 || !this.heeds(wall.id, state)) continue;
      if (!first || ahead < beforeBillow(first, state.player.x, state.player.z)) first = wall;
    }
    if (first) this.slipThrough(state, first);
  }

  /** Runs for the gap in a wall of water, and dashes through the wall itself if it does not get there. */
  private slipThrough({ player }: SimState, wall: BillowState): void {
    const aside = besideGap(wall, player.x, player.z);
    if (Math.abs(aside) < wall.opening - 0.6) {
      // Right where it should be: stay, whatever else there is to do.
      if (beforeBillow(wall, player.x, player.z) < 5) this.steer(0, 0);
      return;
    }
    const way = aside > 0 ? -1 : 1;
    this.steer(wall.dirZ * way, -wall.dirX * way);
    if (Math.abs(aside) > wall.opening && beforeBillow(wall, player.x, player.z) < 1.9) {
      this.steer(-wall.dirX, -wall.dirZ);
      this.input.dash = true;
    }
  }

  /** Of the fire it sees, it meets some with its sword. The others it dodges. */
  protected duels(pattern: number): boolean {
    let duels = this.nerve.get(pattern);
    if (duels === undefined) this.nerve.set(pattern, (duels = this.rng.chance(this.skill.awareness * NERVE)));
    return duels;
  }

  private isCaged({ giant }: SimState, { ownerId, shape, x, z }: TelegraphState): boolean {
    return giant?.cage != null && giant.enemyId === ownerId && shape === 'circle' && giant.cage.x === x && giant.cage.z === z;
  }

  /** Out through the gap if there is time to run there, or else between the ribs. */
  private breakOut(state: SimState, warning: TelegraphState): void {
    const { player, giant } = state;
    const { x, z, radius, gap } = giant!.cage!;
    if (Math.hypot(player.x - x, player.z - z) > radius + 0.7) return;
    const wayX = x + Math.sin(gap) * (radius + 1) - player.x;
    const wayZ = z + Math.cos(gap) * (radius + 1) - player.z;
    const left = warning.duration - warning.time;
    if (Math.hypot(wayX, wayZ) < PLAYER.speed * (left - 0.05) || player.dashCooldownLeft > left) this.steer(wayX, wayZ);
    else this.leave(state, warning);
  }

  protected canMeet({ enemies, omen, ordeal, player }: SimState, { ownerId }: TelegraphState): boolean {
    if (ordeal) return true;
    // In the thick of it nobody waits for a bolt out of a storm.
    if (omen?.id === 'storm' && ownerId === omen.ownerId) return !enemies.some(({ anim, x, z }) => anim !== 'death' && Math.hypot(x - player.x, z - player.z) < 7);
    const attack = enemies.find(({ id }) => id === ownerId)?.attack;
    return attack === 'claw' || attack === 'rush' || attack === 'cut' || attack === 'iai' || attack === 'cleave' || attack === 'bite' || attack === 'gnaw' || attack === 'sweep';
  }

  /** Stands its ground and strikes once as the blow lands, more or less. */
  protected meet({ enemies, player }: SimState, { id, ownerId }: TelegraphState): void {
    if (player.threatId !== (enemies.some((enemy) => enemy.id === ownerId) ? ownerId : SKY)) return;
    let moment = this.moments.get(id);
    if (moment === undefined) this.moments.set(id, (moment = PARRY.notice / 2 + this.skill.reaction * this.rng.range(-0.7, 0.7)));
    if (player.threatIn > moment || moment < 0) return;
    this.input.slash = true;
    this.moments.set(id, -1);
  }

  /** Waits for a bolt and slashes at it, a little early or late like everybody. */
  private sendBack({ player }: SimState, bolt: SimState['projectiles'][number]): void {
    const speed = Math.hypot(bolt.vx, bolt.vz);
    const dx = player.x - bolt.x;
    const dz = player.z - bolt.z;
    const ahead = (dx * bolt.vx + dz * bolt.vz) / speed;
    const aside = Math.abs(dx * bolt.vz - dz * bolt.vx) / speed;
    if (ahead < 0 || aside > 1) return;
    if (ahead < speed * (0.45 - this.skill.reaction * this.rng.range(0, 1))) this.input.slash = true;
  }

  /** Steps off the line of a bolt, or dashes if it is too close for that. */
  private sidestep(state: SimState, bolt: SimState['projectiles'][number]): void {
    const { player } = state;
    const speed = Math.hypot(bolt.vx, bolt.vz);
    const nx = bolt.vx / speed;
    const nz = bolt.vz / speed;
    const dx = player.x - bolt.x;
    const dz = player.z - bolt.z;
    const ahead = dx * nx + dz * nz;
    const aside = dx * nz - dz * nx;
    if (ahead < -0.3 || ahead > speed * 0.7 || Math.abs(aside) > 1) return;
    const way = aside >= 0 ? 1 : -1;
    this.steer(nz * way, -nx * way);
    if (ahead < speed * 0.16) this.input.dash = true;
  }

  /** Takes the short way out of a painted shape, dashing when walking would be too slow. */
  private leave(state: SimState, warning: TelegraphState): void {
    if (warning.shape === 'line') {
      this.stepAside(state, warning);
      return;
    }
    const { player } = state;
    const dx = player.x - warning.x;
    const dz = player.z - warning.z;
    const distance = Math.hypot(dx, dz);
    const margin = 0.5;
    if (distance > warning.radius + margin) return;
    const nx = distance > 0.01 ? dx / distance : 1;
    const nz = distance > 0.01 ? dz / distance : 0;
    let exit = warning.radius + margin - distance;
    let wayX = nx;
    let wayZ = nz;
    if (warning.shape === 'sector') {
      const fx = Math.sin(warning.facing);
      const fz = Math.cos(warning.facing);
      const angle = Math.atan2(nx * fz - nz * fx, nx * fx + nz * fz);
      const left = warning.halfAngle - Math.abs(angle);
      if (left < -0.25) return;
      const around = distance * Math.sin(Math.min(Math.PI / 2, Math.max(0, left))) + margin;
      if (around < exit) {
        const way = angle >= 0 ? 1 : -1;
        exit = around;
        wayX = nz * way;
        wayZ = -nx * way;
      }
    }
    // A wall behind the way out is no way out.
    if (Math.hypot(player.x + wayX * exit, player.z + wayZ * exit) > ARENA.radius) {
      wayX = -nx;
      wayZ = -nz;
      exit += distance;
    }
    this.steer(wayX, wayZ);
    const timeLeft = warning.duration - warning.time;
    if (exit > PLAYER.speed * 0.8 * timeLeft || timeLeft < 0.15) this.input.dash = true;
  }

  /** Leaves a strip on the nearer side. */
  private stepAside(state: SimState, { x, z, facing, width, duration, time }: TelegraphState): void {
    const { player } = state;
    const sideX = Math.cos(facing);
    const sideZ = -Math.sin(facing);
    const aside = (player.x - x) * sideX + (player.z - z) * sideZ;
    const exit = width / 2 + 0.4 - Math.abs(aside);
    if (exit <= 0) return;
    const way = aside >= 0 ? 1 : -1;
    this.steer(sideX * way, sideZ * way);
    if (exit > PLAYER.speed * 0.8 * (duration - time) || duration - time < 0.15) this.input.dash = true;
  }

  /** Fervor is precious: it takes a small crowd, or a boss within reach. */
  private worthAWheel({ player, enemies, boss }: SimState): boolean {
    let near = 0;
    for (const enemy of enemies) {
      if (!isUp(enemy)) continue;
      const distance = Math.hypot(enemy.x - player.x, enemy.z - player.z) - enemy.radius;
      if (enemy.id === boss?.enemyId && distance < 3) return true;
      if (distance < 5) near++;
    }
    return near >= 3;
  }

  /** Sends the blades out when there is something to hit, and calls them back once they have struck. */
  protected command(state: SimState): void {
    const { volley, blades, formation, lockId } = state;
    this.volleyWait -= TICK;
    this.pointLeft -= TICK;
    this.input.volleyHeld = this.pointLeft > 0;
    if (formation.id !== this.formation) this.input.formation = true;
    if (volley.phase === 'ready' && state.wheel.ready && this.worthAWheel(state)) this.input.wheel = true;
    if (volley.phase === 'ready' && lockId !== 0) {
      if (this.volleyWait <= 0) {
        this.input.volley = true;
        const away = state.enemies.filter(isUp).map((enemy) => Math.hypot(enemy.x - state.player.x, enemy.z - state.player.z) - enemy.radius).filter((distance) => distance < 11);
        // Nobody points while somebody is upon him.
        if ((away.length >= 2 || state.boss) && Math.min(...away) > ELBOW_ROOM && this.rng.chance(this.skill.awareness * POINTS)) {
          this.pointLeft = POINT.after + POINT.gap * blades.length + this.skill.reaction;
          this.input.volleyHeld = true;
        }
      }
      this.volleyWait = this.input.volley ? this.rng.range(0.2, 0.9) : this.volleyWait;
    } else if (volley.phase === 'flying' && blades.every((blade) => blade.phase === 'hold' || blade.phase === 'orbit')) {
      if (this.volleyWait <= 0) {
        this.input.volley = true;
        this.volleyWait = this.rng.range(0, 0.8);
      }
    }
  }
}

/** Whether its edge is within so many metres of him. */
const near = ({ player }: SimState, { x, z, radius }: EnemyState, reach: number) => Math.hypot(x - player.x, z - player.z) - radius <= reach;

/** The same person with the fists: raises both arms where the swordsman would answer a blow, and keeps the ground for a crowd or a lord. */
export class FistBot extends Bot {
  private thunderWait = 0;
  private chainWait = 0;
  private quakeWait = 0;
  /** With so many blows in his arms he lets go. */
  private patience = 1;

  override decide(state: SimState): PlayerInput {
    const input = super.decide(state);
    if (state.fist?.ward) this.stand(state);
    return input;
  }

  /** Behind his arms he looks at whoever is next to strike, and does not run. */
  private stand(state: SimState): void {
    const { ward } = state.fist!;
    const { player, enemies, telegraphs } = state;
    const foes = enemies.filter(isUp);
    const threat = foes.find(({ id }) => telegraphs.some(({ ownerId }) => ownerId === id)) ?? foes.sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z))[0];
    Object.assign(this.input, { dash: false, dashHeld: false, slash: false, volley: false });
    if (!threat) return;
    this.steer(threat.x - player.x, threat.z - player.z);
    const { notches, age } = ward!;
    if (age > 14 && notches >= this.patience && near(state, threat, FIST.out.reach[notches])) this.input.volley = true;
  }

  /** Only a lord on his knees lies open to him. */
  protected override pounce({ enemies, player, time }: SimState): void {
    const lord = enemies.find((enemy) => enemy.kneels > 0 && isWithinFlash(player, enemy));
    if (!lord) {
      this.opening.id = 0;
      return;
    }
    if (this.opening.id !== lord.id) this.opening = { id: lord.id, heeded: this.rng.chance(this.skill.awareness), from: time + this.skill.reaction * this.rng.range(0.9, 1.8) };
    if (this.opening.heeded && time >= this.opening.from && Math.hypot(lord.x - player.x, lord.z - player.z) < LAST.reach) this.input.chain = true;
  }

  /** The arms go up in time, more or less. Without them he strikes or leaves like anybody else. */
  protected override meet(state: SimState, warning: TelegraphState): void {
    const { player, fist } = state;
    if (!fist || fist.ward || fist.wardLeft > 0) return;
    const left = warning.duration - warning.time;
    if (left > 0.32 + this.skill.reaction * this.rng.range(0, 0.6)) return;
    const owner = state.enemies.find(({ id }) => id === warning.ownerId);
    if (owner) this.steer(owner.x - player.x, owner.z - player.z);
    this.input.volley = true;
    this.patience = state.boss ? 1 : 1 + this.rng.int(3);
  }

  /** Nothing strikes for him from afar, so he has to go in again. */
  protected override keeps(_: SimState, wounded: boolean, crowd: number): number {
    return crowd >= (wounded ? 3 : 6) ? 4 : SLASH.triggerRange * 0.75;
  }

  /** His arms stop whatever comes from one side, a slam as well as a claw. */
  protected override canMeet(state: SimState, warning: TelegraphState): boolean {
    return (this.mayRaise(state) && state.enemies.some(({ id }) => id === warning.ownerId)) || super.canMeet(state, warning);
  }
  private readonly mayRaise = ({ fist }: SimState) => !!fist && (!!fist.ward || fist.wardLeft === 0);

  protected override mount(): void {
    this.input.dashHeld = false;
  }
  protected override call(): void {}

  protected override command(state: SimState): void {
    const { fist } = state;
    if (!fist || fist.ward) return;
    const { input } = this;
    const within = (reach: number) => state.enemies.filter((enemy) => isUp(enemy) && near(state, enemy, reach));
    const lord = within(FIST.quake.reach).some(({ id }) => id === state.boss?.enemyId);
    if (fist.blows < FIST.full) this.quakeWait = this.skill.reaction * this.rng.range(1, 3);
    else if (lord || within(FIST.quake.reach).length >= 3) {
      this.quakeWait -= TICK;
      if (this.quakeWait <= 0) input.wheel = true;
    }
    if (!fist.link) this.chainWait = this.skill.reaction * this.rng.range(0.4, 1.4);
    else if (within(2.4).length > 0) {
      this.chainWait -= TICK;
      if (this.chainWait <= 0) input.chain = true;
    }
    if (fist.thunderLeft > 0) this.thunderWait = this.rng.range(0.1, 0.9);
    else if (within(FIST.thunder.reach).length > 0) {
      this.thunderWait -= TICK;
      if (this.thunderWait <= 0) input.thrust = true;
    }
    // In the thick of it the arms go up as well.
    if (within(2.4).length >= 5 && this.rng.chance(this.skill.awareness * TICK * 2)) input.volley = true;
  }
}

/** Metres within which she counts those who come for her. */
const BEHIND = 9;
/** Beats that are left of her circle when she would rather have all of them at once. */
const SPENDS = 4;

/**
 * The same person with the brush: keeps her distance, sets a circle where they are about to be, lets a star fall on whoever it does not
 * reach or at her own feet when they have come too close, and lets it beat until a few beats are left.
 */
export class SealBot extends Bot {
  private drawWait = 0;
  private grandWait = 0;
  private burstWait = 0;
  private starWait = 0;
  /** With so many beats left she lets go of it. */
  private patience: number = SPENDS;

  /** She only has to be within reach of her brush. */
  protected override keeps(): number {
    return 4.6;
  }

  /** While her circle burns she stays where it lies between her and those who come for her. */
  protected override fight(state: SimState): void {
    super.fight(state);
    const circle = state.seal?.circle;
    if (!circle || state.offer) return;
    const { player } = state;
    const foes = state.enemies.filter((enemy) => isUp(enemy) && near(state, enemy, BEHIND));
    if (foes.length === 0) return;
    const wayX = circle.x - foes.reduce((sum, { x }) => sum + x, 0) / foes.length;
    const wayZ = circle.z - foes.reduce((sum, { z }) => sum + z, 0) / foes.length;
    const far = Math.hypot(wayX, wayZ);
    // They stand in it already.
    if (far < 1) return;
    const goalX = circle.x + (wayX / far) * (circle.radius + 0.6);
    const goalZ = circle.z + (wayZ / far) * (circle.radius + 0.6);
    if (Math.hypot(goalX, goalZ) < ARENA.radius - 1 && Math.hypot(goalX - player.x, goalZ - player.z) > 0.7) this.steer(goalX - player.x, goalZ - player.z);
  }

  /** Khai Trận for a lord on his knees. */
  protected override pounce({ enemies, player, time }: SimState): void {
    const lord = enemies.find((enemy) => enemy.kneels > 0 && Math.hypot(enemy.x - player.x, enemy.z - player.z) - enemy.radius < LAST.reach);
    if (!lord) {
      this.opening.id = 0;
      return;
    }
    if (this.opening.id !== lord.id) this.opening = { id: lord.id, heeded: this.rng.chance(this.skill.awareness), from: time + this.skill.reaction * this.rng.range(0.9, 1.8) };
    if (this.opening.heeded && time >= this.opening.from) this.input.chain = true;
  }

  /** Somebody small is upon her, and a star at her feet would throw him back before he strikes. */
  protected override canMeet(state: SimState, { ownerId, duration, time }: TelegraphState): boolean {
    const owner = state.enemies.find(({ id }) => id === ownerId);
    return !!owner && owner.id !== state.boss?.enemyId && state.seal?.starLeft === 0 && duration - time > SEAL.star.falls * TICK && near(state, owner, SEAL.star.radius);
  }
  protected override meet(): void {
    this.input.thrust = true;
  }

  protected override mount(): void {
    this.input.dashHeld = false;
  }
  protected override call(): void {}

  protected override command(state: SimState): void {
    const { seal, boss } = state;
    if (!seal) return;
    const { input } = this;
    const up = state.enemies.filter(isUp);
    const lordly = (enemy: EnemyState) => enemy.id === boss?.enemyId || enemy.kind === 'gate' || enemy.kind === 'brute' || enemy.trait !== null;
    const worth = (foes: readonly EnemyState[]) => foes.reduce((sum, enemy) => sum + (lordly(enemy) ? 3 : 1), 0);
    const close = up.filter((enemy) => near(state, enemy, SEAL.circle.looks));
    if (seal.drawLeft > 0 || worth(close) < 2) this.drawWait = this.skill.reaction * this.rng.range(0.5, 2);
    else if ((this.drawWait -= TICK) <= 0) {
      input.volley = true;
      this.patience = 1 + this.rng.int(SPENDS + 1);
    }
    const { circle } = seal;
    // It goes first to whoever has come too close, and else to those whom her circle does not reach.
    const beyond = up.filter((enemy) => near(state, enemy, SEAL.star.far) && (!circle || Math.hypot(enemy.x - circle.x, enemy.z - circle.z) - enemy.radius > circle.radius));
    if (seal.starLeft > 0 || (worth(up.filter((enemy) => near(state, enemy, SEAL.star.radius))) < 1 && worth(beyond) < (circle ? 1 : 2))) this.starWait = this.skill.reaction * this.rng.range(0.7, 2);
    else if ((this.starWait -= TICK) <= 0) input.thrust = true;
    if (!circle) return;
    const within = (radius: number) => up.filter((enemy) => Math.hypot(enemy.x - circle.x, enemy.z - circle.z) - enemy.radius <= radius);
    if (seal.charge < SEAL.full || worth(within(SEAL.grand.radius)) < 3) this.grandWait = this.skill.reaction * this.rng.range(1, 3);
    else if ((this.grandWait -= TICK) <= 0) input.wheel = true;
    const left = SEAL.circle.beats - circle.beat;
    if (left > this.patience || seal.charge >= SEAL.full || worth(within(circle.radius)) < 1) this.burstWait = this.skill.reaction * this.rng.range(0.5, 1.5);
    else if ((this.burstWait -= TICK) <= 0) input.chain = true;
  }
}

/** Whoever plays this calling. */
export function botFor(calling: CallingId | undefined, seed: number, skill?: Skill, formation?: FormationId): Bot {
  const Player = calling === 'fist' ? FistBot : calling === 'seal' ? SealBot : Bot;
  return new Player(seed, skill, formation);
}

// --- Rules that hold on every tick ------------------------------------------------

const LIMITS = { enemies: 30, orbs: 140, projectiles: 140, returned: 40, telegraphs: 24, shockwaves: 24, billows: 5, crescents: 9, cores: 8, moons: 3, ridges: 2, stalks: 15 };
const MELEE = new Set(['claw', 'slam', 'cleave', 'leap', 'cut', 'iai', 'pounce', 'bite', 'breach', 'coil', 'grasp', 'palm', 'dig', 'sweep', 'clap', 'gnaw']);
const RANGED = new Set(['bolt', 'rush']);

/** Adds up every number in a list of objects: the sum is finite only if all of them are. */
function total(items: readonly object[]): number {
  let sum = 0;
  for (const item of items) {
    for (const key in item) {
      const value = item[key as keyof typeof item] as unknown;
      if (typeof value === 'number') sum += value;
    }
  }
  return sum;
}

function totalOf(state: SimState): number {
  const { player, soul, intent, myriad, volley, wheel, formation, wave, stats, rank, blades, enemies, orbs, projectiles, returned, telegraphs, shockwaves, billows, crescents, cores, moons, ridges } = state;
  const single = total([player, soul, intent, myriad, volley, wheel, formation, wave, stats, rank, state.fist ?? {}, state.seal ?? {}, state.seal?.circle ?? {}, state.seal?.dab ?? {}, state.seal?.star ?? {}, player.hung ?? {}]) + total([...(state.fist?.quakes ?? []), ...(state.fist?.rolls ?? [])]);
  return single + total(blades) + total(enemies) + total(orbs) + total(projectiles) + total(returned) + total(telegraphs) + total(shockwaves) + total((shockwaves as Shockwave[]).flatMap(({ blow }) => blow ?? [])) + total(billows) + total(crescents) + total(cores) + total(moons) + total(ridges) + total(state.rival?.blades ?? []);
}

/** Whether a point is within a distance of the centre. False for anything that is not a number. */
const within = (x: number, z: number, limit: number) => x * x + z * z <= (limit + 1e-6) ** 2;
const between = (value: number, min: number, max: number) => value >= min && value <= max;

/** At his side, or under his feet, or on the way home from there. */
const AT_REST: ReadonlySet<BladePhase> = new Set(['orbit', 'ride', 'dart', 'recall', 'snared']);

/** Something that is not a number stays that way, so looking everywhere ten times a second is enough. */
const SCAN_EVERY = 6;

/**
 * Returns what is wrong with the state, or null. Every rule is phrased as what
 * must be true, so that a number gone bad breaks it.
 */
export function findViolation(state: SimState): string | null {
  const { player, blades, soul, wave, rank, volley, wheel, formation, still, intent, myriad } = state;
  if (state.tick % SCAN_EVERY === 0 && !Number.isFinite(totalOf(state))) return `a number is not finite: ${JSON.stringify(state)}`;
  if (!within(player.x, player.z, ARENA.radius)) return 'the ronin left the arena';
  if (!between(player.hp, 0, player.maxHp)) return `health is ${player.hp} of ${player.maxHp}`;
  if (!between(player.mail, 0, player.maxHp * BOUND.mail.most) || (player.mail > 0 && !isBonded(state.blessings, 'mail'))) return `a mail of ${player.mail}`;
  const { hung } = player;
  if (!between(player.moonLeft, 0, HUYEN_NGUYET.rests * TICK) || (hung && (state.calling !== 'sword' || !between(hung.age, -HUYEN_NGUYET.opens, HUYEN_NGUYET.hangs)))) return `a moon that rests for ${player.moonLeft} s, and ${JSON.stringify(hung)}`;
  if ((state.phase === 'dead') !== (player.hp === 0)) return `the run is ${state.phase} with ${player.hp} health`;
  for (const { x, z, radius } of OBSTACLES) {
    if (within(player.x - x, player.z - z, radius + PLAYER.radius - 1e-5)) return 'the ronin stands inside a stone';
  }
  if (!between(soul.gauge, 0, soul.need) || !between(soul.fervor, 0, 1)) return `gauge ${soul.gauge}/${soul.need}, fervor ${soul.fervor}`;
  if (!between(soul.edge, 0, CRESCENT.souls)) return `${soul.edge} souls in the edge of the katana`;
  if (!between(intent.charge, 0, 1) || intent.ready !== (intent.charge === 1)) return `sword intent is ${intent.charge}, ${intent.ready}`;
  if (myriad.active && (state.phase !== 'playing' || !between(myriad.time, 0, MYRIAD.ends) || !within(myriad.x, myriad.z, ARENA.radius))) return `the swords are called at ${myriad.time} s, ${myriad.x}, ${myriad.z}, while the run is ${state.phase}`;
  if (!Number.isInteger(wave.number) || !(wave.number >= 1) || !(wave.remaining >= 0) || !(wave.timer >= 0)) return `wave ${wave.number} with ${wave.remaining} left`;
  if (!between(rank.points, rank.floor, rank.next - 1)) return `rank ${rank.index} with ${rank.points} points`;
  const armed = CALLINGS[state.calling].blades;
  if (!between(blades.length, armed ? 1 : 0, armed ? MAX_BLADES : 0)) return `${blades.length} blades`;
  if ((state.calling === 'fist') !== !!state.fist) return `a ${state.calling} with ${JSON.stringify(state.fist)}`;
  if (state.fist) {
    const { blows, force, link, quakes, rolls, thunderLeft, ward, wardLeft, way } = state.fist;
    if (!between(blows, 0, FIST.full) || !Number.isInteger(force) || force < 0) return `a wind of ${blows} and a force of ${force}`;
    if (!between(thunderLeft, 0, FIST.thunder.rests * TICK) || !between(wardLeft, 0, FIST.ward.rests * TICK)) return `his thunder rests for ${thunderLeft} s and his arms for ${wardLeft} s`;
    if (rolls.length > 2 || rolls.some(({ age }) => !between(age, 0, FIST.thunder.echo))) return `thunder to come: ${JSON.stringify(rolls)}`;
    if (link && !between(link.left, 1, FIST.chain.window)) return `Liên Hoàn can follow for ${link.left} ticks`;
    if (ward && (player.action !== 'ward' || !between(ward.notches, 0, FIST.ward.most) || !between(ward.age, 0, FIST.ward.stands + FIST.ward.longest))) return `${JSON.stringify(ward)} while he is in ${player.action}`;
    if (quakes.length > 6 || !between(way, 0, LAST.reach)) return `${quakes.length} quakes, and ${way} m to go`;
  }
  if ((state.calling === 'seal') !== !!state.seal) return `a ${state.calling} with ${JSON.stringify(state.seal)}`;
  if (state.seal) {
    const { charge, circle, drawing, drawLeft, dab, force, star, starLeft } = state.seal;
    if (!between(charge, 0, SEAL.full) || !Number.isInteger(force) || force < 0) return `a charge of ${charge} and a force of ${force}`;
    if (!between(drawLeft, 0, SEAL.circle.rests * TICK) || !between(starLeft, 0, SEAL.star.rests * TICK)) return `her circle rests for ${drawLeft} s and her star for ${starLeft} s`;
    if (drawing && (player.action !== 'inscribe' || !within(drawing.x, drawing.z, ARENA.radius))) return `she draws a circle at ${drawing.x}, ${drawing.z} while she is in ${player.action}`;
    if (dab && player.action !== 'star') return `she marks a star while she is in ${player.action}`;
    if (star && (!within(star.x, star.z, ARENA.radius) || !between(star.age, 0, SEAL.star.stays))) return `a star of ${star.age} ticks at ${star.x}, ${star.z}`;
    if (circle) {
      const { age, beat, grown, next, radius, x, z } = circle;
      if (!within(x, z, ARENA.radius)) return 'a circle lies outside of the pond';
      if (radius !== (grown < 0 ? SEAL.circle.radius : SEAL.grand.radius) || !between(beat, 1, SEAL.circle.beats) || !between(next, 0, SEAL.circle.every)) return `a circle of ${radius} m has beaten ${beat} times and beats again in ${next} ticks`;
      // Đại Trận gives it two beats more at most, once for each time it is paid for.
      if (!between(age, 0, 30 * 60)) return `a circle has stood for ${age} ticks`;
    }
  }
  if (volley.phase === 'ready' && state.phase === 'playing' && blades.some(({ phase }) => !AT_REST.has(phase))) return 'a volley is ready while blades are out';
  if (blades.filter(({ phase }) => phase === 'ride').length !== (player.action === 'ride' ? 1 : 0)) return `he is in ${player.action} while the blades are in ${blades.map(({ phase }) => phase).join()}`;
  if (!between(formation.restLeft, 0, BELL.rest)) return `the bell rests for ${formation.restLeft} s`;
  if (!between(wheel.presence, 0, 1) || (volley.phase === 'wheel' && wheel.presence === 0)) return `the wheel is ${wheel.presence} there in phase ${volley.phase}`;
  if (volley.phase === 'wheel' && !within(wheel.x - player.x, wheel.z - player.z, 3)) return 'the wheel has lost the ronin';
  if (volley.phase !== 'wheel' && volley.phase !== 'flying' && blades.some((blade) => blade.phase === 'wheel')) return `a blade still turns in phase ${volley.phase}`;
  const stillest = STILL.lasts + GIFTS.mirror.lasts * state.blessings.mirror;
  if (!between(still.left, 0, stillest) || !between(still.since, 0, still.span - 1)) return `the pond is still for ${still.left} s, step ${still.since} of ${still.span}`;
  if (state.phase !== 'playing' && still.left > 0) return `the pond is still while the run is ${state.phase}`;
  if (!Object.values(state.blessings).every((level) => between(level, 0, MAX_BLESSING))) return `blessings are ${JSON.stringify(state.blessings)}`;
  if (state.offer && (state.phase !== 'playing' || wave.phase !== 'intermission')) return `lotuses are open while the run is ${state.phase}, ${wave.phase}`;
  for (const { x, z, held, level } of state.offer?.lotuses ?? []) {
    if (!within(x, z, OFFER.within + OFFER.reach) || !between(held, 0, 1) || !between(level, 1, MAX_BLESSING)) return `a lotus at ${x}, ${z} is held for ${held} at level ${level}`;
  }
  for (let i = 0; i < blades.length; i++) {
    const { x, y, z, dx, dy, dz, slot, phase } = blades[i];
    if (slot !== i) return `blade ${i} is in slot ${slot}`;
    if (!between(dx * dx + dy * dy + dz * dz, 1 - 1e-6, 1 + 1e-6)) return 'a blade direction is not unit length';
    if (!within(x, z, ARENA.radius + 4) || !between(y, 0.05, 6)) return `a blade in ${phase} is at ${x}, ${y}, ${z}`;
  }
  if (state.rival) {
    const { enemyId, blades: fangs } = state.rival;
    if (!state.enemies.some(({ id, kind }) => id === enemyId && kind === 'rival')) return 'the blades of the rival have outlived it';
    if (!between(fangs.length, 0, RIVAL.blades[1])) return `the rival has ${fangs.length} blades`;
    for (const { x, y, z, dx, dy, dz, phase } of fangs) {
      if (!between(dx * dx + dy * dy + dz * dz, 1 - 1e-6, 1 + 1e-6)) return 'the direction of a fang is not unit length';
      if (!within(x, z, ARENA.radius + 4) || !between(y, 0.05, 6)) return `a fang in ${phase} is at ${x}, ${y}, ${z}`;
    }
  }
  if (state.dragon) {
    const { enemyId, grip } = state.dragon;
    const dragon = state.enemies.find(({ id }) => id === enemyId);
    if (dragon?.kind !== 'dragon') return 'the coils of the dragon have outlived it';
    if (!between(dragon.y, -DRAGON.depth, 2.5) || !between(grip, 0, 1)) return `the dragon is at a height of ${dragon.y} with a grip of ${grip}`;
  }
  if (state.giant) {
    const { enemyId, part, cage, bearing } = state.giant;
    const giant = state.enemies.find(({ id }) => id === enemyId);
    if (giant?.kind !== 'giant') return 'the hands of the giant have outlived him';
    if (giant.radius !== GIANT.parts[part].radius || !between(giant.y, 0, 3)) return `the ${part} of the giant has a radius of ${giant.radius} at a height of ${giant.y}`;
    if (!between(Math.abs(bearing), 0, GIANT.sweep.halfAngle + 1e-6)) return `the arm of the giant is at ${bearing}`;
    // Thrown off balance by a blade, he drops it with his next step.
    const holds = (giant.attack === 'art' && giant.anim === 'attack') || (giant.animTime < 2 * TICK && (giant.anim === 'stagger' || giant.anim === 'death'));
    if (cage && (!holds || !within(cage.x, cage.z, ARENA.radius) || !between(cage.time, 0, cage.closes))) return `a cage stands for ${cage.time} s while the giant is in ${giant.anim} ${giant.attack}`;
  }
  if (player.heldBy !== 0) {
    const ghost = state.enemies.find(({ id }) => id === player.heldBy);
    // Struck down or thrown off balance after he has moved, it lets go with his next step.
    if (state.phase !== 'playing' || (ghost && ghost.kind !== 'mada')) return `a ${ghost?.kind} holds the ronin while the run is ${state.phase}`;
    if (ghost && ghost.attack === 'drag' && !within(player.x - ghost.x, player.z - ghost.z, 3)) return 'the hands of a ghost are too long';
  }
  return findCrowdViolation(state);
}

function findCrowdViolation(state: SimState): string | null {
  const { enemies, orbs, projectiles, returned, telegraphs, shockwaves, billows, crescents, cores, moons, ridges } = state;
  if (state.phase === 'dead' && state.workshop && (state.workshop.casts.length || state.workshop.shards.length || state.workshop.seal)) {
    return 'the workshop still has a live attack or a counter after the fall';
  }
  let windups = 0;
  let shots = 0;
  if (enemies.filter(({ kind, anim }) => kind === 'mada' && (anim === 'windup' || anim === 'attack')).length > 1) return 'two ghosts reach for the ronin at once';
  for (const enemy of enemies) {
    const { kind, hp, maxHp, anim, attack, flash } = enemy;
    if (!within(enemy.x, enemy.z, ARENA.radius)) return `a ${kind} left the arena`;
    if (!between(hp, 0, maxHp) || !between(flash, 0, 1)) return `a ${kind} has ${hp} of ${maxHp} health and flash ${flash}`;
    if ((hp === 0) !== (anim === 'death')) return `a ${kind} with ${hp} health is in ${anim}`;
    if (enemy.wardedBy && (enemy.trait || !enemies.some(({ id, trait }) => id === enemy.wardedBy && trait === 'aegis'))) return `a ${kind} stands behind a shield that is not there`;
    if (!between(enemy.belly, 0, kind === 'toad' ? TOAD.belly : kind === 'gate' ? GATE.holds : 0)) return `a ${kind} has ${enemy.belly} souls in its belly`;
    if (anim === 'death' && enemy.belly > 0) return `a ${kind} has kept ${enemy.belly} souls in death`;
    if (enemy.tongue && (attack !== 'tongue' || anim !== 'attack' || !within(enemy.tongue.x - enemy.x, enemy.tongue.z - enemy.z, TOAD.reach * ELITE.size + 1.5))) return `the tongue of a ${kind} is out in ${anim} ${attack}`;
    if (anim !== 'windup' || attack === null) continue;
    if (RANGED.has(attack)) shots++;
    if (MELEE.has(attack)) windups++;
    if (enemy.workshopRole) {
      if (state.phase === 'dead') continue;
      // The craft layer draws the actual attack shape. A generic pond warning cannot stand in for it.
      const scene = state.workshop;
      // The seal that a player has earned wipes the ink of one of them off the scroll, who then goes on without a stroke.
      const wiped = scene?.site === 'paper' && scene.borrow === 'spent' && !!enemy.workshopCast;
      if (!scene?.site || (!wiped && !scene.casts.some((c) => c.owner === enemy.id && c.born <= scene.clock + 1 && c.due > scene.clock))) {
        return `${enemy.workshopRole} winds up ${attack} without a workshop warning at ${state.tick}`;
      }
    } else if (MELEE.has(attack) && !telegraphs.some((warning) => warning.ownerId === enemy.id)) {
      return `a ${kind} winds up ${attack} without a warning`;
    }
  }
  const { fox } = state;
  if (fox && (!Number.isInteger(fox.tails) || !between(fox.tails, 0, FOX.tails) || !between(fox.still, 0, 1))) return `a fox has ${fox.tails} tails, and the pond is ${fox.still} still`;
  if (fox?.maze) {
    const { dens, time } = fox.maze;
    if (dens.length > FOX.maze.counts[1] || dens.filter(({ real }) => real).length !== 1) return `${dens.length} foxes sit there, and ${dens.filter(({ real }) => real).length} of them are real`;
    if (!dens.every((den) => within(den.x, den.z, ARENA.radius) && within(den.toX, den.toZ, ARENA.radius))) return 'a fox sits or leaps outside of the arena';
    if (!between(time, 0, 12)) return `a maze has lasted for ${time} s`;
  }
  const { webs } = state;
  if (webs.filter(({ torn }) => torn < 0).length > SPIDER.web.most) return `${webs.length} webs hang at once`;
  for (const { age, held, torn, x, z } of webs) {
    if (!within(x, z, ARENA.radius) || !between(age, 0, SPIDER.web.lasts + TICK) || torn > SPIDER.web.sinks) return `a web hangs at ${x}, ${z}, ${age} s old and torn for ${torn} s`;
    if (held.length > (torn < 0 ? SPIDER.web.holds : 0)) return `a web holds ${held.length} blades`;
  }
  const held = webs.flatMap((web) => web.held);
  if (new Set(held).size !== held.length || !state.blades.every(({ id, phase }) => (phase === 'snared') === held.includes(id))) return `webs hold ${held.join()} of ${state.blades.map(({ id, phase }) => `${id} ${phase}`).join()}`;
  const { holes } = state;
  if (holes.length > ICE.hole.most) return `${holes.length} holes are open in the ice at once`;
  for (const { age, radius, x, z } of holes) if (!within(x, z, ARENA.radius) || !between(radius, ICE.hole.least, ICE.hole.widest) || !between(age, 0, ICE.hole.stays + ICE.hole.closes + TICK)) return `a hole of ${radius} m is open at ${x}, ${z}, ${age} s old`;
  for (const { iced, kind } of enemies) if (!between(iced, 0, ICE.frost.lasts)) return `a ${kind} is sealed in ice for ${iced} s`;
  const { biome, whirls, wind } = state;
  if (!between(wind.force, 0, 1) || (wind.force > 0 && biome !== 'autumn')) return `the wind blows at ${wind.force} in ${biome}`;
  if (whirls.length > WIND.whirl.most) return `${whirls.length} whirls of leaves are on the pond at once`;
  for (const { left, x, z } of whirls) if (!within(x, z, ARENA.radius) || !between(left, 0, WIND.whirl.lives)) return `a whirl of leaves is at ${x}, ${z} for ${left} s more`;
  const { ordeal } = state;
  if (ordeal && (state.wave.phase !== 'intermission' || state.offer || ordeal.fates.length > ordeal.bolts || !between(ordeal.bolts, ORDEAL.bolts.first, ORDEAL.bolts.most))) return `an ordeal of ${ordeal.bolts} bolts, ${ordeal.fates.join()}, in phase ${state.wave.phase}`;
  if (!Number.isInteger(state.laden) || !between(state.laden, 0, LEVIN.most)) return `${state.laden} blows of thunder`;
  if (windups > 3) return `${windups} melee attackers wind up at once`;
  if (shots > 2) return `${shots} shots are in the making at once`;
  for (const { ownerId, time, duration } of telegraphs) {
    const owned = enemies.some((enemy) => enemy.id === ownerId && enemy.anim !== 'death') || fox?.maze?.dens.some(({ id }) => id === ownerId) || cores.some((core) => core.id === ownerId) || state.omen?.ownerId === ownerId || state.ordeal?.ownerId === ownerId || state.army?.id === ownerId || state.grove.stalks.some(({ id, by, cut, lands }) => id === ownerId && by === 'foe' && between(cut, 0, lands)) || (state.ferry?.id === ownerId && between(state.ferry.strikes, 0, FERRY.pole.winds));
    if (!owned) return 'a warning has outlived its owner';
    if (!between(time, 0, duration + 1e-6)) return 'a warning is overdue';
  }
  for (const orb of orbs) if (!within(orb.x, orb.z, ARENA.radius) || !between(orb.age, 0, 7)) return `an orb is ${orb.age.toFixed(1)} s old`;
  for (const bolt of projectiles) if (!within(bolt.x, bolt.z, ARENA.radius + 1)) return 'a bolt left the arena';
  for (const bolt of returned) if (!within(bolt.x, bolt.z, ARENA.radius + 2)) return 'a returned bolt left the arena';
  for (const { x, z, flown, range } of crescents) {
    if (!within(x, z, ARENA.radius + 1.5) || !between(flown, 0, range)) return `a crescent flew ${flown} of ${range} m, to ${x}, ${z}`;
  }
  for (const { id, x, z, time, duration } of cores) {
    if (!within(x, z, ARENA.radius) || !between(time, 0, duration)) return `a core at ${x}, ${z} has burned for ${time} of ${duration} s`;
    if (!telegraphs.some(({ ownerId }) => ownerId === id)) return 'a core burns without a warning';
  }
  for (const { x, z, time, duration } of moons) {
    if (!within(x, z, ARENA.radius) || !between(time, 0, duration)) return `a moon at ${x}, ${z} has shone for ${time} of ${duration} s`;
  }
  for (const { x, z, dirX, dirZ, run, length } of ridges) {
    if (!within(x + dirX * run, z + dirZ * run, ARENA.radius + 0.5) || !between(run, 0, length)) return `a ridge from ${x}, ${z} has come ${run} of ${length} m`;
  }
  const { stalks, fades } = state.grove;
  if (stalks.length > LIMITS.stalks || !between(fades, -1, GROVE.fades)) return `${stalks.length} stalks, ${fades} s after a lord has come`;
  for (const { x, z, at, cut, age, height, lands, rest } of stalks) {
    if (!within(x, z, ARENA.radius) || !between(at, 0, height) || !between(rest, 0, GROVE.spring.rest)) return `a stalk at ${x}, ${z} is cut at ${at} of ${height} m and rests ${rest} s`;
    if (cut < 0 ? cut !== -1 : age < 0 || lands === 0) return `a stalk of ${age} s has been cut for ${cut} of ${lands} s`;
  }
  if (enemies.length > LIMITS.enemies) return `${enemies.length} enemies`;
  if (orbs.length > LIMITS.orbs) return `${orbs.length} orbs`;
  if (projectiles.length > LIMITS.projectiles) return `${projectiles.length} bolts`;
  if (returned.length > LIMITS.returned) return `${returned.length} returned bolts`;
  if (telegraphs.length > LIMITS.telegraphs) return `${telegraphs.length} warnings`;
  if (shockwaves.length > LIMITS.shockwaves) return `${shockwaves.length} shockwaves`;
  if (billows.length > LIMITS.billows) return `${billows.length} walls of water`;
  if (crescents.length > LIMITS.crescents) return `${crescents.length} crescents`;
  if (cores.length > LIMITS.cores) return `${cores.length} cores`;
  if (moons.length > LIMITS.moons) return `${moons.length} moons`;
  if (ridges.length > LIMITS.ridges) return `${ridges.length} ridges`;
  return null;
}

// --- Playing a run -------------------------------------------------------------------

export interface RunOptions {
  /** Only for comparisons with pre-expansion pond saves. Ordinary runs use the live route. */
  pondOnly?: boolean;
  /** Apply the same axis quantisation and recording as a real ranked client. */
  recorded?: boolean;
  seed: number;
  biome?: BiomeId;
  arms?: ArmsId;
  calling?: CallingId;
  /** What it has sworn before it sets out. */
  vows?: readonly OathId[];
  skill?: Skill;
  /** The formation the bot keeps. */
  formation?: FormationId;
  /** The gift it goes for. */
  favourite?: BlessingId;
  /** Stops after conquering this many zones or after this much time. */
  zones?: number;
  maxSeconds?: number;
  /** Stops as soon as it is past this wave. */
  waves?: number;
  /** Replaces the bot, for example to stand still. */
  decide?: (state: SimState) => PlayerInput;
  /** Checks the rules on every tick. On by default; without it a run is several times faster. */
  inspect?: boolean;
  onTick?: (sim: Sim, events: readonly GameEvent[]) => void;
}

export interface RunReport {
  seed: number;
  /** Zones conquered, and the wave the run ended in. */
  zones: number;
  wave: number;
  died: boolean;
  seconds: number;
  /** Time at which each zone was conquered. */
  zoneTimes: number[];
  /** Length of each boss fight. */
  bossTimes: number[];
  /** Health left, as a share, when each zone was conquered. */
  health: number[];
  /** The wave that brought the first new blade, and the first merge. */
  firstBlade: number | null;
  firstMerge: number | null;
  merges: number;
  bestTier: number;
  blades: number;
  rank: number;
  damageTaken: Record<number, number>;
  violation: string | null;
}

/** Longest a run may go without a kill, a new wave or a hit on the warden before it counts as stuck. */
const STUCK_AFTER = 90;

export function playRun(options: RunOptions): RunReport {
  const { seed, skill = SENSIBLE, zones = Infinity, waves = Infinity, maxSeconds = 1200, inspect = true, onTick } = options;
  const sim = options.recorded ? recorded(createSim()) : createSim();
  const { state } = sim;
  sim.startRun({ seed, biome: options.biome, arms: options.arms, calling: options.calling, vows: options.vows, pondOnly: options.pondOnly });
  const bot = botFor(options.calling, seed, skill, options.formation);
  bot.favourite = options.favourite;
  const decide = options.decide ?? ((s: SimState) => bot.decide(s));
  const report: RunReport = {
    seed,
    zones: 0,
    wave: 1,
    died: false,
    seconds: 0,
    zoneTimes: [],
    bossTimes: [],
    health: [],
    firstBlade: null,
    firstMerge: null,
    merges: 0,
    bestTier: 1,
    blades: 0,
    rank: 0,
    damageTaken: {},
    violation: null,
  };
  let bossSince = 0;
  let progressAt = 0;
  let lastAttack = 'other';
  /** A function of its own, because V8 throws the code of the long loop below away again and again when it leaves a short one inside it. */
  const note = (events: readonly GameEvent[], where: number) => {
    for (const event of events) {
      if (event.type === 'enemyAttack') lastAttack = event.attack;
      else if (event.type === 'playerHit') report.damageTaken[where] = (report.damageTaken[where] ?? 0) + event.damage;
      else if (event.type === 'bladeGained') report.firstBlade ??= where;
      else if (event.type === 'bladeMerged') report.firstMerge ??= where;
      else if (event.type === 'bossSpawn') bossSince = state.stats.time;
      else if (event.type === 'bossDefeated') {
        report.zones++;
        report.zoneTimes.push(state.stats.time);
        report.bossTimes.push(state.stats.time - bossSince);
        report.health.push(state.player.hp / state.player.maxHp);
      }
      const { type } = event;
      if (type === 'kill' || type === 'waveStart' || (type === 'hit' && event.enemyId === state.boss?.enemyId)) progressAt = state.stats.time;
    }
  };
  while (state.phase === 'playing' && report.zones < zones && state.wave.number <= waves && state.stats.time < maxSeconds) {
    sim.step(decide(state));
    const events = sim.drainEvents();
    const where = state.wave.number;
    note(events, where);
    onTick?.(sim, events);
    if (inspect) report.violation = findViolation(state);
    if (!report.violation && state.stats.time - progressAt > STUCK_AFTER) {
      report.violation = `nothing happened for ${STUCK_AFTER} s in wave ${where}, last attack ${lastAttack}`;
    }
    if (report.violation) break;
  }
  report.died = state.phase === 'dead';
  report.seconds = state.stats.time;
  report.wave = state.wave.number;
  report.merges = state.stats.merges;
  report.blades = state.blades.length;
  report.bestTier = Math.max(0, ...state.blades.map((blade) => blade.tier));
  report.rank = state.rank.index;
  return report;
}

/** Until V8 has compiled the rules, a run costs about twice as much. A file calls this outside of its tests, whose time is counted. */
export const warmUp = () => void playRun({ seed: 1, maxSeconds: 120 });
