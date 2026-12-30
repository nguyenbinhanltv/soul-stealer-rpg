/**
 * What a blow feels like: how hard the camera shakes, where it is pushed, for how long time stands still, and for how long it
 * crawls. A plain function of what the simulation reports, so all of it can be tuned and tested in one place.
 */
import type { DamageSource, EnemyKind, GameEvent } from '../game/types';
import { felt, skills, stages } from '../world/crafts/fist';
import * as seal from '../world/crafts/seal';
import type { Marks } from '../world/frames';

export interface Feel {
  /** 0.2 is a tap, 0.6 a heavy impact. */
  shake?: number;
  /** A direction on the ground, and how far the view is pushed along it, in metres. */
  kick?: readonly [x: number, z: number, metres: number];
  /** A share of its distance that the view goes back, and for how many seconds. */
  back?: readonly [share: number, seconds: number];
  /** Seconds for which time stands still. */
  stop?: number;
  /** Of two stops in short order only the first one counts, unless the second weighs more. */
  weight?: number;
  /** Seconds for which time crawls. */
  crawl?: number;
}

/** Weights of a stop. A blow has none; then comes somebody's end, and then what is never left out. */
const END = 1;
export const ALWAYS = 2;

/** How heavily they fall. Lords have an end of their own. */
const HEFT: Record<EnemyKind, number> = { husk: 1, wisp: 0.8, toad: 1, spider: 1.2, mada: 1, kasa: 1.2, brute: 2.2, gate: 0, warden: 0, rival: 0, dragon: 0, giant: 0, fox: 0 };
const ELITE = 0.8;
/** What he does with his own hands, as opposed to his flying blades. */
const BY_HAND: ReadonlySet<DamageSource> = new Set<DamageSource>(['katana', 'thrust', 'issen', 'parry', 'hurl', 'turned', 'crescent', 'rush', 'burst', 'quake', 'chain', 'grand', 'unseal']);
/**
 * The skills of the fist fighter: how far they push the view is told by the open world, and here a blow that meets somebody is felt
 * in the hand as well. The first palm of Song Kình and the low blows of Liên Hoàn are only knocks.
 */
function driven({ skill, stage, count, facing, x, z, toX, toZ, circle }: Extract<GameEvent, { type: 'act' }>): Feel | null {
  if (seal.isWork(skill)) return written(seal.felt(skill, stage), count, circle?.left);
  // A circle that beats is felt by those in it.
  if (skill === 'inscribe') return null;
  // A blow that his arms have stopped drives him back a little.
  if (skill === 'ward') return stage >= stages.ward.first && stage <= stages.ward.third ? { shake: 0.2, kick: along(facing, -0.12), stop: 0.05 } : null;
  const shake: Marks['shake'] = skill === 'rush' ? (stage === 2 ? skills.rush.marks.shake : undefined) : felt(skill, stage, Math.hypot(toX - x, toZ - z));
  if (!shake) return count ? { kick: along(facing, 0.05), shake: 0.06 } : null;
  if (skill === 'quake') return { shake: 0.44, ...(count && { stop: 0.07 }) };
  const { push = 0.1 } = shake;
  return { kick: along(facing, count ? push : push / 2), ...(count && { shake: 0.2, stop: 0.05 }) };
}
/** Of the skills of a master of seals only two shake the ground: the wide circle, from which the view steps back, and the one that bursts, by as much as was left of it. */
function written(shake: Marks['shake'] | undefined, count: number, left: number = seal.unseal.strokes): Feel | null {
  if (!shake) return null;
  const { back, seconds } = shake;
  return { shake: back ? 0.4 : 0.14 + (0.2 * left) / seal.unseal.strokes, ...(back && { back: [back, seconds] }), ...(count && { stop: 0.06 }) };
}
/** So many who fall within so many seconds are one great blow. */
export const REAPED = { count: 3, within: 0.25 };
/** For so long time crawls after the last of a wave. */
export const LAST_OF_WAVE = 0.72;

/** Seconds for which somebody has only just fallen. */
const MOMENT = 0.1;

const along = (heading: number, metres: number) => [Math.sin(heading), Math.cos(heading), metres] as const;

/** Remembers just enough to know how somebody fell, and how many with him. */
export class Feeling {
  private clock = 0;
  private readonly falls: number[] = [];
  private blow: { enemyId: number; source: DamageSource; dirX: number; dirZ: number } | null = null;
  private last: { x: number; z: number; at: number } | null = null;

  /** Where somebody has fallen this very moment. */
  get grave(): Readonly<{ x: number; z: number }> | null {
    return this.last && this.clock - this.last.at < MOMENT ? this.last : null;
  }

  clear(): void {
    this.clock = 0;
    this.last = null;
    this.falls.length = 0;
    this.blow = null;
  }

  /** On simulated time. */
  advance(seconds: number): void {
    this.clock += seconds;
  }

  of(event: GameEvent): Feel | null {
    switch (event.type) {
      case 'act':
        return driven(event);
      case 'hit': {
        this.blow = event;
        if (event.technique && !event.warded) {
          const heavy = event.technique !== 'flank';
          return { kick: [event.dirX, event.dirZ, heavy ? .19 : .1], shake: heavy ? .18 : .08, stop: heavy ? .065 : .035 };
        }
        const crit = event.crit ? { stop: 0.045 } : null;
        return event.source === 'katana' || event.source === 'thrust' ? { kick: [event.dirX, event.dirZ, event.crit ? 0.14 : 0.06], ...crit } : crit;
      }
      case 'kill':
        return this.fell(event);
      case 'counter':
        return event.climax ? { shake: event.family === 'crush' ? 0.46 : 0.2, kick: [event.dirX, event.dirZ, 0.12], stop: 0.06 } : null;
      case 'bladeImpact':
        return event.archetype === 'crush' ? { shake: 0.34, stop: 0.05 } : null;
      case 'awaken':
        return event.first ? { shake: 0.4, stop: 0.1, weight: ALWAYS } : { shake: 0.2 };
      case 'relic':
        return event.family === 'crush' ? { shake: 0.5, kick: [event.dirX, event.dirZ, 0.16] } : { shake: event.family === 'pierce' ? 0.38 : 0.16 };
      case 'recallCleave':
        return { shake: 0.3, stop: 0.06 };
      case 'bellRing':
        return { shake: 0.32, kick: [event.dirX, event.dirZ, 0.18], stop: 0.07 };
      case 'toll':
        return event.full ? { shake: 0.5, kick: [event.dirX, event.dirZ, 0.14], stop: 0.07 } : { shake: 0.08 };
      case 'bambooCut':
        return event.by === 'cut' ? { kick: along(event.heading, 0.05) } : null;
      case 'bambooFall':
        return { shake: event.by === 'lord' ? 0.05 : Math.min(0.24, 0.09 + 0.05 * event.count) };
      case 'bambooSpring':
        return { kick: [event.dirX, event.dirZ, 0.12] };
      case 'lampCut':
        return { kick: [event.dirX, event.dirZ, 0.07], ...(event.left === 0 ? { stop: 0.07 } : null) };
      case 'iceBurst':
        return { shake: 0.2 };
      case 'whirlRuns':
        return { kick: along(event.heading, 0.08) };
      case 'poleStrike':
        return { shake: 0.2 };
      case 'webTorn':
        return event.by === 'steel' ? { kick: along(event.heading, 0.05 * event.blown) } : null;
      case 'enemySpawn':
        return event.kind === 'gate' ? { shake: 0.4 } : null;
      case 'seized':
        return { shake: 0.3 };
      case 'drain':
        return { shake: 0.16 };
      case 'freed':
        return event.torn ? { shake: 0.26, stop: 0.05 } : null;
      case 'dredge':
      case 'crash':
      case 'fangRecall':
        return { shake: 0.24 };
      case 'collide':
        return { shake: event.otherId ? 0.08 + 0.06 * event.count : 0.2, ...(event.count > 1 ? { stop: 0.04 } : null) };
      case 'enemyAttack':
        return event.attack === 'exhale' ? { shake: 0.3 } : null;
      case 'spill':
        return { shake: 0.14 + 0.02 * event.souls, stop: 0.05 };
      case 'wardBreak':
        return { shake: 0.2 };
      case 'slash':
        return event.drawn ? { shake: 0.22, kick: along(event.facing, 0.22) } : null;
      case 'boltTurned':
        return { shake: 0.2, kick: along(event.facing, 0.16), stop: 0.06 };
      case 'parry':
        return { shake: 0.34, kick: along(event.facing, -0.24), stop: 0.1, weight: ALWAYS };
      case 'returnEnd':
        return event.hit ? { shake: 0.14 } : null;
      case 'crescent':
        return { shake: 0.3, kick: along(event.facing, 0.2), stop: 0.05 };
      case 'still':
        return { stop: 0.1, weight: ALWAYS };
      case 'myriad':
        return { shake: 0.3 };
      case 'myriadRise':
      case 'artStrike':
        return { shake: 0.36 };
      case 'myriadFall':
        return { shake: 1, stop: 0.13, weight: ALWAYS };
      case 'rideStart':
        return { kick: [event.dirX, event.dirZ, 0.14] };
      case 'craneStrike':
        return event.guards ? { shake: 0.12 } : null;
      case 'rideEnd':
        return event.shoots ? { kick: [event.dirX, event.dirZ, 0.2] } : null;
      case 'issen':
        return { kick: [event.dirX, event.dirZ, 0.2] };
      case 'thrustLeave':
        return { kick: [event.dirX, event.dirZ, 0.1] };
      case 'kneel':
        return { shake: 0.55, stop: 0.16, weight: ALWAYS, crawl: 0.8 };
      case 'guardRise':
        return { shake: event.kind === 'rival' ? 0.14 : 0.34 };
      case 'guardPass':
        return { shake: 0.1 };
      case 'guardStrike': {
        const stop = event.kind === 'dragon' ? { stop: 0.05 } : event.kind === 'fox' ? { stop: 0.02 } : { stop: 0.11, weight: ALWAYS };
        return { shake: { warden: 0.7, rival: 0.42, dragon: 0.24, giant: 0.75, fox: 0.13 }[event.kind], ...(event.kind === 'warden' ? { kick: along(event.facing, 0.3) } : null), ...(event.count > 0 ? stop : null) };
      }
      case 'issenLand':
        return { shake: 0.36, kick: [event.dirX, event.dirZ, -0.22], stop: 0.1, weight: ALWAYS };
      case 'wheelForm':
        return { shake: 0.25 };
      case 'wheelRelease':
        return { shake: 0.32, stop: 0.05 };
      case 'groundImpact':
        return { shake: event.hostile ? 0.45 : 0.3 };
      case 'skyfall':
        return { shake: 0.42, stop: 0.04 };
      case 'boltCaught':
        return { shake: event.great ? 0.6 : 0.45, stop: event.great ? 0.13 : 0.09, weight: ALWAYS };
      case 'artDraw':
        return { shake: event.round ? 0.18 : 0.5 };
      case 'rivalCut':
        return { shake: event.shadow ? 0.16 : 0.34, kick: along(event.facing, event.shadow ? 0.06 : 0.16) };
      case 'splash':
        return { shake: 0.16 * event.size };
      case 'jet':
        return { shake: 0.22 };
      case 'lash':
        return { shake: 0.24, kick: along(event.facing, 0.08) };
      case 'shadeBurst':
        return { shake: 0.4 };
      // The one he has been looking for.
      case 'foxFound':
        return { shake: 0.5, stop: 0.12, weight: ALWAYS, crawl: 0.45 };
      case 'tailLost':
        return { shake: 0.16 };
      case 'billow':
        return { shake: 0.34 };
      case 'playerHit':
        return { shake: 0.5, kick: [event.dirX, event.dirZ, 0.3], stop: 0.07, weight: END };
      case 'playerDeath':
        return { shake: 0.7, stop: 0.25, weight: ALWAYS, crawl: 1.1 };
      case 'duelWon':
        return { crawl: 0.9 };
      case 'bossSpawn':
        return { shake: 0.6 };
      case 'bossPhase':
        return { shake: 0.7 };
      case 'bossDefeated':
        return { shake: 1, stop: 0.22, weight: ALWAYS, crawl: 1.3 };
      case 'sworn':
        return { shake: 0.4, stop: 0.08 };
      case 'bond':
        return { shake: 0.4 };
      case 'blessing':
      case 'mailStruck':
        return { shake: 0.24 };
      case 'biome':
        return event.passage ? { shake: 0.3 } : null;
      default:
        return null;
    }
  }

  /** Whoever falls by his hand is felt in the hand. What his blades do further off is only seen, unless it is heavy, or many at once. */
  private fell({ enemyId, kind, trait, x, z }: Extract<GameEvent, { type: 'kill' }>): Feel | null {
    this.last = { x, z, at: this.clock };
    if (kind === 'gate') return { shake: 0.7, stop: 0.12, weight: ALWAYS };
    const heft = HEFT[kind] + (trait ? ELITE : 0);
    if (HEFT[kind] === 0) return null;
    const { blow, clock, falls } = this;
    falls.push(clock);
    while (falls[0] < clock - REAPED.within) falls.shift();
    const kick = blow?.enemyId === enemyId ? ([blow.dirX, blow.dirZ, 0.05 + 0.06 * heft] as const) : undefined;
    if (falls.length >= REAPED.count) {
      falls.length = 0;
      return { shake: 0.36, stop: 0.095, weight: END, ...(kick ? { kick } : null) };
    }
    if (kick && BY_HAND.has(blow!.source)) return { shake: 0.09 * heft, kick, stop: 0.03 + 0.022 * heft, weight: END };
    return heft >= 1.8 ? { shake: 0.12 * heft, stop: 0.05, weight: END } : { shake: 0.05 * heft };
  }
}
