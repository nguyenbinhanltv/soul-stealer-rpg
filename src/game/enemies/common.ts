/** What every enemy shares: rising, turning, walking, winding up, being interrupted and dying. */
import { bendRoundLanterns, freeSpot } from '../arena';
import { ELITE, ENEMIES, foeDamage, foeHealth, GATE, isBoss, TICK, TOAD, TOLL } from '../config';
import { Math } from '../exact';
import { dropWarning, isDue } from '../hazards';
import { EPSILON, length, share, TAU, turnTowards } from '../math';
import { releaseSouls } from '../orbs';
import { turnsAside } from '../parry';
import { addPoints } from '../progression';
import { haste } from '../signs';
import type { AttackId, EliteTrait, EnemyAnim, EnemyKind, EnemyState } from '../types';
import { strikePlayer } from '../vitals';
import { emit, findEnemy, nextId, type Enemy, type World } from '../world';
import { loosened } from '../wounds';

/** Clip lengths from scripts/assets/contract.json. */
export const CLIPS: Record<EnemyKind, { spawn: number; hurt: number; death: number }> = {
  husk: { spawn: 0.9, hurt: 0.25, death: 0.7 },
  wisp: { spawn: 0.9, hurt: 0.25, death: 0.7 },
  kasa: { spawn: 0.9, hurt: 0.25, death: 0.7 },
  toad: { spawn: 0.9, hurt: 0.25, death: 0.8 },
  spider: { spawn: 0.9, hurt: 0.25, death: 0.9 },
  mada: { spawn: 0.9, hurt: 0.25, death: 0.8 },
  brute: { spawn: 1.1, hurt: 0.3, death: 1 },
  gate: { spawn: 1.8, hurt: 0.3, death: 2.2 },
  warden: { spawn: 2, hurt: 0.3, death: 2.4 },
  rival: { spawn: 2, hurt: 0.3, death: 2.4 },
  dragon: { spawn: 2, hurt: 0.3, death: 2.6 },
  giant: { spawn: 2.4, hurt: 0.3, death: 3.2 },
  fox: { spawn: 2, hurt: 0.3, death: 2.4 },
};

/** Feet higher than this are out of reach of every blade. */
const OUT_OF_REACH = 1.6;
/** So is whoever has gone deeper than this. */
const UNDER_WATER = -0.9;
/** Most melee attackers winding up at once. A boss always has a place of its own. */
const MAX_WINDUPS = 3;
const STEADY_AFTER_HURT = 1;
const STEADY_AFTER_STAGGER = 1.3;

export function setAnim(enemy: Enemy, anim: EnemyAnim, duration = 0): void {
  enemy.anim = anim;
  enemy.animTime = 0;
  enemy.animDuration = duration;
  enemy.severed = false;
}

export const isAlive = (enemy: Enemy) => enemy.anim !== 'death';

/** Share of its recovery after which a water ghost has gone under again. */
const GOES_UNDER = 0.78;

/** A water ghost of which only the hair can be seen. */
export function isSunken({ kind, anim, animTime, animDuration }: Readonly<EnemyState>): boolean {
  if (kind !== 'mada') return false;
  return anim === 'spawn' || anim === 'idle' || anim === 'move' || anim === 'windup' || (anim === 'recover' && animTime > animDuration * GOES_UNDER);
}

/** Whether blades can touch it. While rising it becomes solid halfway up. */
export function isHittable(enemy: Enemy): boolean {
  if (isSunken(enemy)) return false;
  if (enemy.anim === 'death' || enemy.anim === 'slip' || enemy.kneels > 0) return false;
  if (enemy.anim === 'spawn') return enemy.animTime >= enemy.animDuration / 2;
  return enemy.y < OUT_OF_REACH && enemy.y > UNDER_WATER && !(enemy.attack === 'roar' && enemy.anim === 'attack') && !isAway(enemy);
}

/** Nobody shoulders these aside, or knocks them over. */
export const isHeavy = (enemy: Enemy) => enemy.kind === 'brute' || enemy.kind === 'gate' || isBoss(enemy);

/** Gone altogether, while the shadows of the rival strike, or while nobody knows which of the foxes is real. */
export const isVanished = ({ kind, anim, attack }: Enemy) => anim === 'attack' && ((kind === 'rival' && attack === 'art') || attack === 'maze');
/** That, or the rival while it dashes. */
const isAway = (enemy: Enemy) => isVanished(enemy) || (enemy.kind === 'rival' && enemy.anim === 'attack' && enemy.attack === 'evade');

const OWN_PATH: ReadonlySet<AttackId | null> = new Set(['leap', 'rush', 'pounce', 'iai', 'bite', 'breach', 'coil', 'flit']);
/** The dragon is on its way as soon as it goes under. */
const DIVES: ReadonlySet<AttackId | null> = new Set(['breach', 'coil', 'art']);
const hasDived = ({ kind, anim, attack, y }: Enemy) => kind === 'dragon' && (y < UNDER_WATER || (anim === 'windup' && DIVES.has(attack)));

/** A hand of the giant on its way back to him, or an arm that sweeps. */
const isDrawnBack = ({ kind, anim, attack, y }: Enemy) => kind === 'giant' && (y > OUT_OF_REACH || (anim === 'attack' && attack === 'sweep'));

/** Mid-leap, mid-rush, or nothing but smoke: nobody shoulders it aside, and its path is its own. */
export const isAloft = (enemy: Enemy) => isDrawnBack(enemy) || enemy.anim === 'slip' || (enemy.anim === 'attack' && OWN_PATH.has(enemy.attack)) || isAway(enemy) || hasDived(enemy);

export const animDone = (enemy: Enemy) => enemy.animDuration > 0 && enemy.animTime >= enemy.animDuration - EPSILON;

export function spawnEnemy(w: World, kind: EnemyKind, x: number, z: number, trait: EliteTrait | null = null): Enemy {
  const spec = ENEMIES[kind];
  const { wave, player, enemies } = w.state;
  const elite = trait !== null;
  const size = elite ? ELITE.size : 1;
  const hp = Math.round(spec.hp * foeHealth(wave.number) * (elite ? ELITE.hp : 1));
  const spot = freeSpot(x, z, spec.radius * size);
  const enemy: Enemy = {
    id: nextId(w),
    kind,
    x: spot.x,
    y: 0,
    z: spot.z,
    px: spot.x,
    py: 0,
    pz: spot.z,
    facing: Math.atan2(player.x - spot.x, player.z - spot.z),
    hp,
    maxHp: hp,
    radius: spec.radius * size,
    height: spec.height * size,
    trait,
    wardedBy: 0,
    slipTo: null,
    anim: 'spawn',
    animTime: 0,
    animDuration: CLIPS[kind].spawn,
    attack: null,
    encore: false,
    severed: false,
    thrown: 0,
    flash: 0,
    wounds: 0,
    bornOf: 0,
    tolled: 0,
    kneels: 0,
    belly: 0,
    digestLeft: 0,
    tongue: null,
    vx: 0,
    vz: 0,
    pushX: 0,
    pushZ: 0,
    surge: null,
    speed: spec.speed * (elite ? ELITE.speed : 1) * haste(w),
    damage: spec.damage * foeDamage(wave.number) * (elite ? ELITE.damage : 1),
    souls: spec.souls * (elite ? ELITE.souls : 1),
    points: spec.points * (elite ? ELITE.points : 1),
    cooldown: w.rng.range(0.2, 0.9),
    steadyLeft: 0,
    warning: null,
    struck: false,
    spared: 0,
    way: 0,
    restLeft: 0,
    circle: w.rng.sign(),
    circleLeft: w.rng.range(1.5, 3.5),
    sway: w.rng.range(0, TAU),
    groundedLeft: 0,
    slipRest: w.rng.range(0, 1.5),
    settled: false,
    summoned: false,
    mind: null,
  };
  enemies.push(enemy);
  emit(w, { type: 'enemySpawn', enemyId: enemy.id, kind, x: spot.x, z: spot.z, trait });
  return enemy;
}

/** Elites reach further, in step with their size. */
export const sizeOf = (enemy: Enemy) => (enemy.trait ? ELITE.size : 1);

/** Which way it circles changes every few seconds. */
export function wander(w: World, enemy: Enemy): void {
  enemy.circleLeft -= TICK;
  if (enemy.circleLeft > 0) return;
  enemy.circle = w.rng.sign();
  enemy.circleLeft = w.rng.range(1.5, 3.5);
}

// --- Moving ---------------------------------------------------------------------

/** Never quite zero, so that directions can be divided by it. */
export const distanceToPlayer = (w: World, enemy: Enemy) =>
  Math.max(0.001, length(w.state.player.x - enemy.x, w.state.player.z - enemy.z));

/** Turns towards the ronin at up to `rate` radians per second. */
export function facePlayer(w: World, enemy: Enemy, rate: number): void {
  const { player } = w.state;
  const wanted = Math.atan2(player.x - enemy.x, player.z - enemy.z);
  enemy.facing = turnTowards(enemy.facing, wanted, 0.2, rate * TICK);
}

const way = { x: 0, z: 0 };

/** Speeds up towards a direction (any length), walking round lanterns. */
export function walk(enemy: Enemy, dirX: number, dirZ: number, speed: number, agility: number, distance = 4): void {
  const size = length(dirX, dirZ);
  if (size < 1e-6) {
    halt(enemy, agility);
    return;
  }
  way.x = dirX / size;
  way.z = dirZ / size;
  bendRoundLanterns(way, enemy.x, enemy.z, enemy.radius, distance);
  const part = share(agility);
  enemy.vx += (way.x * speed - enemy.vx) * part;
  enemy.vz += (way.z * speed - enemy.vz) * part;
}

export function halt(enemy: Enemy, agility = 10): void {
  const part = share(agility);
  enemy.vx -= enemy.vx * part;
  enemy.vz -= enemy.vz * part;
}

/** Picks the walking or standing animation, with enough slack between the two to avoid flicker. */
export function showGait(enemy: Enemy): void {
  const speed = length(enemy.vx, enemy.vz);
  if (enemy.anim !== 'move' && speed > 0.6) setAnim(enemy, 'move');
  else if (enemy.anim !== 'idle' && speed < 0.3) setAnim(enemy, 'idle');
}

// --- Attacking --------------------------------------------------------------------

const MELEE: ReadonlySet<AttackId | null> = new Set(['claw', 'slam', 'cleave', 'leap', 'cut', 'pounce', 'grasp']);

/** Keeps crowds readable: only a few melee attackers may wind up at the same time. */
export function mayWindUp(w: World, enemy: Enemy): boolean {
  let busy = 0;
  let wardenPresent = false;
  for (const other of w.state.enemies) {
    if (other.anim === 'windup' && MELEE.has(other.attack)) busy++;
    if (other.kind === 'warden' && isAlive(other)) wardenPresent = true;
  }
  return busy < (wardenPresent && enemy.kind !== 'warden' ? MAX_WINDUPS - 1 : MAX_WINDUPS);
}

export function windUp(w: World, enemy: Enemy, attack: AttackId, duration: number): void {
  enemy.attack = attack;
  enemy.struck = false;
  setAnim(enemy, 'windup', duration);
  emit(w, { type: 'enemyWindup', enemyId: enemy.id, attack, x: enemy.x, z: enemy.z, duration });
}

export function release(w: World, enemy: Enemy, attack: AttackId, duration: number): void {
  enemy.attack = attack;
  setAnim(enemy, 'attack', duration);
  emit(w, { type: 'enemyAttack', enemyId: enemy.id, attack, x: enemy.x, z: enemy.z });
}

/** True once per attack, on the tick its warning runs out. */
export function strikesNow(w: World, enemy: Enemy): boolean {
  if (enemy.struck || !enemy.warning || !isDue(enemy.warning)) return false;
  enemy.struck = true;
  dropWarning(w, enemy);
  return true;
}

/** Ends an attack and rests before the next one. */
export function finishAttack(w: World, enemy: Enemy, rest: number): void {
  enemy.attack = null;
  enemy.cooldown = rest / haste(w);
  setAnim(enemy, 'idle');
}

export function hurtPlayer(w: World, enemy: Enemy, share = 1): void {
  const { player } = w.state;
  if (player.dodgeLeft === 0 && turnsAside(w, enemy)) return;
  strikePlayer(w, enemy.kind, enemy.damage * share, player.x - enemy.x, player.z - enemy.z);
}

// --- Being hit ----------------------------------------------------------------------

/** Breaks off whatever it was doing. Afterwards it cannot be interrupted for a moment, so nothing is locked for good. */
export function interrupt(w: World, enemy: Enemy, anim: 'hurt' | 'stagger', duration: number): void {
  dropWarning(w, enemy);
  enemy.attack = null;
  enemy.tongue = null;
  enemy.steadyLeft = duration + (anim === 'hurt' ? STEADY_AFTER_HURT : STEADY_AFTER_STAGGER);
  setAnim(enemy, anim, duration);
}

/** Whatever a toad has swallowed comes out again, with interest. Returns whether there was anything. */
export function spill(w: World, enemy: Enemy): boolean {
  const { belly, id, x, z } = enemy;
  if (belly === 0) return false;
  const souls = Math.ceil(belly * (1 + TOAD.interest));
  const y = enemy.y + enemy.height * 0.6;
  enemy.belly = enemy.digestLeft = 0;
  releaseSouls(w, x, y, z, souls);
  emit(w, { type: 'spill', enemyId: id, x, y, z, souls });
  return true;
}

/** Everyone a gate has let out who is still about. */
export const offspring = (w: World, gate: Enemy) => w.state.enemies.filter((enemy) => enemy.bornOf === gate.id && isAlive(enemy));

/** One that came through a gate has fallen: its soul goes back behind the doors. */
function claim(w: World, enemy: Enemy): void {
  const gate = findEnemy(w, enemy.bornOf);
  if (!gate || !isAlive(gate) || gate.belly >= GATE.holds) return;
  gate.belly++;
  emit(w, { type: 'claim', enemyId: gate.id, x: enemy.x, y: enemy.y + enemy.height * 0.5, z: enemy.z, held: gate.belly });
}

/** A gate has fallen: the souls behind it come free, and everyone it has let out goes with it. */
function collapse(w: World, gate: Enemy): void {
  gate.souls += gate.belly;
  gate.belly = 0;
  for (const enemy of offspring(w, gate)) defeat(w, enemy);
}

/** Starts its death and frees its souls. It stays in the list until the animation is over. */
export function defeat(w: World, enemy: Enemy): void {
  dropWarning(w, enemy);
  enemy.hp = 0;
  enemy.attack = null;
  enemy.tongue = null;
  enemy.kneels = 0;
  setAnim(enemy, 'death', CLIPS[enemy.kind].death);
  const { stats } = w.state;
  const y = enemy.y + enemy.height * 0.5;
  // Whoever came through a gate would never have been there without it.
  if (enemy.bornOf === 0) stats.kills++;
  if (enemy.mind) stats.bossKills++;
  emit(w, { type: 'kill', enemyId: enemy.id, kind: enemy.kind, x: enemy.x, y, z: enemy.z, trait: enemy.trait });
  if (enemy.kind === 'gate') collapse(w, enemy);
  if (enemy.bornOf === 0) releaseSouls(w, enemy.x, y, enemy.z, enemy.souls + loosened(enemy) + (enemy.tolled > 0 ? TOLL.souls : 0));
  else claim(w, enemy);
  spill(w, enemy);
  addPoints(w, enemy.points);
}
