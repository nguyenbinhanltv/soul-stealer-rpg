/**
 * Phúc lành. After some waves three lotuses open on the pond, and each holds a
 * lasting gift. Standing in one for a moment takes it; the other two close.
 *
 * What a gift does is worked out where it matters, from its level in
 * `state.blessings` and the numbers in `GIFTS`. Lightning is in thunder.ts, what
 * two gifts wake together in bonds.ts, and the black lotus in oaths.ts.
 */
import { isMissed, wakenedBy } from './bonds';
import { callingOf } from './callings';
import { GIFTS, INTERMISSION, MAX_BLESSING, OFFER, TICK } from './config';
import { Math } from './exact';
import { clamp, length } from './math';
import { pledge, updatePledge } from './oaths';
import { refreshCooldowns } from './progression';
import type { BlessingId, LotusState, OathId } from './types';
import { healPlayer } from './vitals';
import { isSworn, strengthen } from './vows';
import { emit, type World } from './world';

/** Which of the three places the lotuses take, from left to right on the screen, by how many there are. */
const PLACES: readonly (readonly (-1 | 0 | 1)[])[] = [[], [0], [-1, 1], [-1, 0, 1]];
const LOTUSES = 3;

/**
 * The gifts he can still receive, in random order, and no more than there are
 * lotuses. One of them always brings him closer to a bond that is half awake.
 */
function draw(w: World): BlessingId[] {
  const { blessings } = w.state;
  // Whoever has sworn away what souls heal is not offered more of it.
  const open = callingOf(w).gifts.filter((id) => blessings[id] < MAX_BLESSING && !(id === 'lotus' && isSworn(w, 'soulless')));
  const drawn: BlessingId[] = [];
  while (drawn.length < LOTUSES && open.length > 0) drawn.push(...open.splice(w.rng.int(open.length), 1));
  const missed = open.filter((id) => isMissed(blessings, id));
  if (missed.length > 0 && !drawn.some((id) => isMissed(blessings, id))) drawn[w.rng.int(drawn.length)] = missed[w.rng.int(missed.length)];
  return drawn;
}

/**
 * Three lotuses rise in an arc between the lanterns: up the screen from the
 * ronin, or down if he is near the upper rim, so that none opens under his feet.
 */
export function beginOffer(w: World, asked?: OathId): void {
  const { player, blessings } = w.state;
  const drawn = draw(w);
  if (drawn.length === 0) return;
  const distance = length(player.x, player.z);
  const share = distance > OFFER.within ? OFFER.within / distance : 1;
  const [x, z] = [player.x * share, player.z * share];
  const way = share < 1 && z < 0 ? 1 : -1;
  const lotuses = drawn.map<LotusState>((id, i) => {
    const side = PLACES[drawn.length][i];
    const reach = side === 0 ? OFFER.middle : OFFER.reach;
    return { blessing: id, level: blessings[id] + 1, x: x + Math.sin(side * OFFER.angle) * reach, z: z + way * Math.cos(side * OFFER.angle) * reach, held: 0 };
  });
  const oath = pledge(w, x, z, way, asked);
  w.state.offer = { time: 0, lotuses, oath };
  emit(w, { type: 'offer', lotuses: lotuses.map(({ blessing, level, x, z }) => ({ blessing, level, x, z })), oath: oath && { id: oath.id, x: oath.x, z: oath.z } });
}

/** The wave waits meanwhile. Its countdown goes on once he has chosen, or let them close. */
export function updateOffer(w: World): void {
  const { state } = w;
  const { offer, player, wave } = state;
  if (!offer) return;
  offer.time += TICK;
  if (offer.time < OFFER.opens) return;
  for (const lotus of offer.lotuses) {
    const inside = length(player.x - lotus.x, player.z - lotus.z) < OFFER.radius;
    // Running through one is not a choice.
    lotus.held = clamp(lotus.held + (inside ? TICK : -TICK) / OFFER.hold, 0, 1);
    if (lotus.held < 1) continue;
    state.offer = null;
    wave.timer = OFFER.after;
    bless(w, lotus.blessing, lotus.x, lotus.z);
    return;
  }
  updatePledge(w);
  if (offer.time < OFFER.closes) return;
  state.offer = null;
  wave.timer = INTERMISSION;
}

/** Raises a gift by one level. */
export function bless(w: World, id: BlessingId, x = w.state.player.x, z = w.state.player.z): void {
  const { blessings } = w.state;
  if (blessings[id] >= MAX_BLESSING) return;
  const woken = wakenedBy(blessings, id);
  const level = ++blessings[id];
  refreshCooldowns(w);
  if (id === 'bones') {
    healPlayer(w, strengthen(w, GIFTS.bones.hp));
  }
  emit(w, { type: 'blessing', blessing: id, level, x, z });
  if (woken) emit(w, { type: 'bond', bond: woken, x, z });
}
