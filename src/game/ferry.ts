/**
 * Vong Thuyền, the boat of the dead. In the first wave of a zone it gathers out of the mist and goes round behind the dais,
 * and it stops for nobody. Souls hang from its side in lanterns. His steel cuts them down, and they are his; what still hangs
 * there at the end of its way is gone. The ferryman does not leave his place, but his pole is long. Once he has nothing left to lose
 * he bows, and gives back a little of what the night has cost.
 */
import { constrain } from './arena';
import { FERRY, foeDamage, PLAYER, stepOf, TICK, zoneOf, type FormSpec } from './config';
import { Math } from './exact';
import { within } from './forms';
import { cutBySteel } from './grove';
import { covers, erase, paint } from './hazards';
import { countDown, EPSILON, length, turnBetween } from './math';
import { releaseSouls } from './orbs';
import { isUnderWay } from './passing';
import { healPlayer, strikePlayer } from './vitals';
import { emit, nextId, type Ferry, type World } from './world';

type Arc = Pick<FormSpec, 'range' | 'halfAngle' | 'halfWidth'>;

/** A lantern is felled this far from the line of One Flash. */
const FLASH_WIDTH = 1.3;
/** Whoever is this fast through the air, or this deep in the water, is not pushed aside. */
const OVER_IT = 0.9;

/** Puts it where it is on its course. */
function sail(ferry: Ferry): void {
  const { radius } = FERRY.course;
  ferry.x = Math.sin(ferry.way) * radius;
  ferry.z = -Math.cos(ferry.way) * radius;
  ferry.facing = Math.atan2(ferry.side * Math.cos(ferry.way), ferry.side * Math.sin(ferry.way));
}

const remember = (ferry: Ferry) => Object.assign(ferry, { px: ferry.x, pz: ferry.z, pfacing: ferry.facing });

/** A wave begins: in some of them the boat is on its way. From which side follows from the seed alone. */
export function callFerry(w: World, visit = zoneOf(w.state.wave.number)): void {
  const { seed, wave } = w.state;
  if (wave.number < FERRY.first || stepOf(wave.number) !== FERRY.step) return;
  const side = (seed + visit) % 2 === 0 ? 1 : -1;
  const ferry: Ferry = {
    id: nextId(w),
    side,
    way: -side * FERRY.course.from,
    x: 0,
    z: 0,
    px: 0,
    pz: 0,
    facing: 0,
    pfacing: 0,
    wave: wave.number,
    waits: FERRY.waits,
    lamps: FERRY.lamps.map(() => -1),
    strikes: -1,
    rest: FERRY.pole.rests[0],
    blows: 0,
    mark: { x: 0, z: 0 },
    warning: null,
  };
  sail(ferry);
  remember(ferry);
  w.state.ferry = ferry;
}

/** The side that looks at the middle of the pond is where the lanterns hang. */
export function lampAt(ferry: Pick<Ferry, 'x' | 'z' | 'facing' | 'side'>, lamp: number): { x: number; z: number } {
  const ahead = FERRY.lamps[lamp];
  const [aheadX, aheadZ] = [Math.sin(ferry.facing), Math.cos(ferry.facing)];
  const out = FERRY.out * ferry.side;
  return { x: ferry.x + aheadX * ahead - aheadZ * out, z: ferry.z + aheadZ * ahead + aheadX * out };
}

export const lampsLeft = ({ lamps }: Pick<Ferry, 'lamps'>) => lamps.filter((cut) => cut < 0).length;

// --- Cutting ----------------------------------------------------------------------

function free(w: World, ferry: Ferry, lamp: number, dirX: number, dirZ: number): void {
  const { first, more, most } = FERRY.souls;
  const { x, z } = lampAt(ferry, lamp);
  const souls = Math.min(most, Math.floor(first + more * (zoneOf(w.state.wave.number) - 1)));
  const size = Math.max(EPSILON, length(dirX, dirZ));
  ferry.lamps[lamp] = 0;
  releaseSouls(w, x, FERRY.height, z, souls);
  const left = lampsLeft(ferry);
  emit(w, { type: 'lampCut', lamp, x, y: FERRY.height, z, dirX: dirX / size, dirZ: dirZ / size, souls, left });
  if (left > 0) return;
  lower(w, ferry);
  healPlayer(w, w.state.player.maxHp * FERRY.thanks);
}

/** Calls `cut` with every lantern that still hangs. */
function eachLamp(ferry: Ferry, cut: (lamp: number, x: number, z: number) => void): void {
  ferry.lamps.forEach((age, lamp) => {
    if (age >= 0) return;
    const { x, z } = lampAt(ferry, lamp);
    cut(lamp, x, z);
  });
}

/** One stroke of his katana takes down one lantern, the closest in its arc. */
export function cutLamps(w: World, facing: number, arc: Arc): void {
  const { ferry, player } = w.state;
  if (!ferry) return;
  let closest = -1;
  let nearest = Infinity;
  eachLamp(ferry, (lamp, x, z) => {
    const distance = length(x - player.x, z - player.z);
    if (distance >= nearest || !within(arc, distance, turnBetween(facing, Math.atan2(x - player.x, z - player.z)), FERRY.girth)) return;
    closest = lamp;
    nearest = distance;
  });
  if (closest < 0) return;
  const { x, z } = lampAt(ferry, closest);
  free(w, ferry, closest, x - player.x, z - player.z);
}

/** One Flash takes down whatever hung along its way. */
export function flashLamps(w: World): void {
  const { ferry, player } = w.state;
  if (!ferry) return;
  const { fromX, fromZ, toX, toZ } = player.issen;
  const span = Math.max(EPSILON, length(toX - fromX, toZ - fromZ));
  const dirX = (toX - fromX) / span;
  const dirZ = (toZ - fromZ) / span;
  eachLamp(ferry, (lamp, x, z) => {
    const ahead = (x - fromX) * dirX + (z - fromZ) * dirZ;
    const aside = (x - fromX) * dirZ - (z - fromZ) * dirX;
    if (ahead > -FLASH_WIDTH && ahead < span + FLASH_WIDTH && Math.abs(aside) < FLASH_WIDTH) free(w, ferry, lamp, dirX, dirZ);
  });
}

/** The closest lantern he could cut from where he stands: what a slash is for that is meant for nobody. */
export function lampInReach(w: World, reach: number): { x: number; z: number } | null {
  const { ferry, player } = w.state;
  if (!ferry) return null;
  let best: { x: number; z: number } | null = null;
  let nearest = reach + FERRY.girth;
  eachLamp(ferry, (_, x, z) => {
    const distance = length(x - player.x, z - player.z);
    if (distance > nearest) return;
    best = { x, z };
    nearest = distance;
  });
  return best;
}

// --- The ferryman -----------------------------------------------------------------

/** He takes his pole back, whatever he was about to do with it. */
function lower(w: World, ferry: Ferry): void {
  if (ferry.warning) erase(w, ferry.warning);
  ferry.warning = null;
  ferry.strikes = -1;
}

function wield(w: World, ferry: Ferry): void {
  const { player } = w.state;
  const { harm, radius, reach, rests, winds } = FERRY.pole;
  if (ferry.warning) {
    ferry.strikes -= TICK;
    if (ferry.strikes > EPSILON) return;
    const { x, z } = ferry.mark;
    if (covers(w, ferry.warning)) strikePlayer(w, 'ferry', harm * foeDamage(w.state.wave.number), player.x - ferry.x, player.z - ferry.z);
    emit(w, { type: 'poleStrike', x, z, radius });
    lower(w, ferry);
    ferry.rest = rests[++ferry.blows % rests.length];
    return;
  }
  ferry.rest = countDown(ferry.rest);
  if (ferry.rest > 0 || lampsLeft(ferry) === 0 || length(player.x - ferry.x, player.z - ferry.z) > reach) return;
  Object.assign(ferry.mark, { x: player.x, z: player.z });
  ferry.strikes = winds;
  ferry.warning = paint(w, ferry, 'circle', player.x, player.z, 0, radius, winds);
  emit(w, { type: 'poleLift', x: player.x, z: player.z, duration: winds });
}

// --- The boat ---------------------------------------------------------------------

/** Nobody stands in its way for long. The hull shoves him to the side on which he is already. */
function shove(ferry: Ferry, body: { x: number; z: number; vx: number; vz: number }, radius: number): void {
  const { length: half, push, width } = FERRY.hull;
  const aheadX = Math.sin(ferry.facing);
  const aheadZ = Math.cos(ferry.facing);
  const dx = body.x - ferry.x;
  const dz = body.z - ferry.z;
  const along = Math.max(-half, Math.min(half, dx * aheadX + dz * aheadZ));
  const awayX = dx - aheadX * along;
  const awayZ = dz - aheadZ * along;
  const away = length(awayX, awayZ);
  const gap = width + radius - away;
  if (gap <= 0) return;
  // Right on its keel he goes to the side of the dais.
  const nx = away > EPSILON ? awayX / away : -aheadZ * ferry.side;
  const nz = away > EPSILON ? awayZ / away : aheadX * ferry.side;
  const step = Math.min(gap, push * TICK);
  body.x += nx * step;
  body.z += nz * step;
  constrain(body, radius);
}

function clearTheWay(w: World, ferry: Ferry): void {
  const { enemies, player } = w.state;
  if (player.action !== 'dash' && player.action !== 'issen' && player.action !== 'ride' && !isUnderWay(player)) shove(ferry, player, PLAYER.radius);
  for (const enemy of enemies) if (enemy.anim !== 'death' && Math.abs(enemy.y) < OVER_IT) shove(ferry, enemy, enemy.radius);
}

/** One tick. It keeps to the time of his foes, which is slower in still water; only a lantern falls in his. */
export function updateFerry(w: World, foesMove: boolean): void {
  const { ferry, phase, wave } = w.state;
  if (!ferry) return;
  ferry.lamps.forEach((cut, lamp) => {
    if (cut >= 0) ferry.lamps[lamp] = cut + TICK;
  });
  if (ferry.waits <= 0 && phase === 'playing') {
    eachLamp(ferry, (lamp, x, z) => {
      const heading = cutBySteel(w, { x, z }, lamp);
      if (heading !== null) free(w, ferry, lamp, Math.sin(heading), Math.cos(heading));
    });
  }
  if (!foesMove) return;
  remember(ferry);
  if (ferry.waits > 0) {
    ferry.waits -= TICK;
    if (ferry.waits <= 0) emit(w, { type: 'ferryCome', x: ferry.x, z: ferry.z });
    return;
  }
  const speed = wave.number === ferry.wave ? FERRY.speed : FERRY.hurries;
  ferry.way += (ferry.side * speed * TICK) / FERRY.course.radius;
  sail(ferry);
  clearTheWay(w, ferry);
  if (phase === 'playing') wield(w, ferry);
  else lower(w, ferry);
  if (ferry.way * ferry.side < FERRY.course.from) return;
  lower(w, ferry);
  emit(w, { type: 'ferryGone', left: lampsLeft(ferry) });
  w.state.ferry = null;
}
