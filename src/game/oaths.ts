/**
 * Huyết Thệ. Behind the three lotuses a black one may open. Standing in it for
 * longer than in the others swears an oath: one strength and one burden, both
 * for the rest of the run, and only one oath in all. The lotuses stay open.
 *
 * What an oath does is worked out where it matters, from `state.oath` and the
 * numbers in `SWORN`.
 */
import { BOUND, OATH, OATH_ORDER, OFFER, SWORN, TICK } from './config';
import { Math } from './exact';
import { clamp, length } from './math';
import { refreshCooldowns } from './progression';
import type { OathId, PledgeState } from './types';
import { emit, type World } from './world';

/** Which oath he is asked for this time, if any. */
function ask(w: World): OathId | null {
  const { oath, wave, blessings } = w.state;
  if (oath !== null || wave.number < OATH.from || !w.rng.chance(OATH.chance)) return null;
  // Whoever lives by the blood lotus is not asked to give it up.
  const open = OATH_ORDER.filter((id) => id !== 'soulless' || blessings.lotus === 0);
  return open[w.rng.int(open.length)];
}

/** The black lotus of an offer around (x, z) that opens up the screen (`way` -1) or down, never under his feet. */
export function pledge(w: World, x: number, z: number, way: number, id = ask(w)): PledgeState | null {
  if (id === null) return null;
  const { player } = w.state;
  const places = OATH.angles.map((angle) => ({ x: x + Math.sin(angle) * OATH.reach, z: z + way * Math.cos(angle) * OATH.reach }));
  const place = places.find((spot) => length(spot.x - player.x, spot.z - player.z) >= OATH.clear) ?? places[0];
  return { id, ...place, held: 0 };
}

export function updatePledge(w: World): void {
  const { offer, player } = w.state;
  if (!offer?.oath) return;
  const { oath } = offer;
  const inside = length(player.x - oath.x, player.z - oath.z) < OFFER.radius;
  oath.held = clamp(oath.held + (inside ? TICK : -TICK) / OATH.hold, 0, 1);
  if (oath.held < 1) return;
  offer.oath = null;
  offer.time = Math.min(offer.time, OFFER.closes - OATH.leaves);
  swear(w, oath.id, oath.x, oath.z);
}

export function swear(w: World, id: OathId, x = w.state.player.x, z = w.state.player.z): void {
  const { state } = w;
  const { player } = state;
  if (state.oath !== null) return;
  state.oath = id;
  if (id === 'frail') {
    player.maxHp = Math.round(player.maxHp * SWORN.frail.health);
    player.hp = Math.min(player.hp, player.maxHp);
    // The petals never cover more than their share of him.
    player.mail = Math.min(player.mail, player.maxHp * BOUND.mail.most);
  }
  refreshCooldowns(w);
  emit(w, { type: 'sworn', oath: id, x, z });
}
