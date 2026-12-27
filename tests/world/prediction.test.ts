import { expect, it } from 'vitest';
import { Interest } from '../../server/world/interest';
import { freshHero } from '../../src/world/build';
import { actor } from '../../src/world/hits';
import { LocalMotion } from '../../src/world/prediction';
import { key, neutral } from '../../src/world/protocol';
import { lakePlaces, origin, pt } from '../../src/world/shore';
import { Zone } from '../../src/world/zone';

function atLake() {
  const z = new Zone('lake', 'test');
  const p = z.join('me', freshHero('Lam'));
  z.step();
  const f = new Interest().frame(z, p, 0);
  const motion = new LocalMotion();
  motion.receive(f, p, 1000);
  const see = (now: number) => motion.advance(1 / 60, now, pt(0, 0), f, p);
  const press = (keys: number, seq = 1) => motion.press(seq, { ...neutral(), keys, z: -1 }, 1001, f, p, []);
  return { f, p, motion, see, press };
}

it('starts a local slash before the first packet and cancels a rejected command at the right acknowledgement', () => {
  const { p, f, motion, see, press } = atLake();
  press(key.slash, 3);
  expect(see(1010).anim).toBe('slash_1');
  expect(p.anim).toBe('idle');
  motion.receive({ ...f, ack: 2 }, p, 1050);
  expect(see(1060).anim).toBe('slash_1');
  motion.receive({ ...f, ack: 3 }, p, 1100);
  expect(see(1105)).toBe(p);
});

it('respects the closed ice, the action cooldown and the edge of the world even with no recent server confirmation', () => {
  const { p, f, motion, see, press } = atLake();
  Object.assign(p, lakePlaces.ice);
  motion.receive(f, p, 1000);
  press(key.dash);
  expect(see(1010).anim).toBe('dash');
  for (let i = 0; i < 15; i++) see(1020 + 16 * i);
  expect(motion.position).toEqual(pt(lakePlaces.ice.x, lakePlaces.ice.z));
  expect(p.z).toBe(-9);
  expect(see(1250).anim).toBe('idle');
  motion.reset();
  Object.assign(p, pt(154, 0));
  motion.receive(f, p, 1000);
  f.dash = 8;
  press(key.dash);
  expect(see(1020)).toBe(p);
  motion.advance(0.1, 1030, pt(1, 0), f, p);
  expect(motion.position.x).toBe(154);
});

it('previews a guard only for an incoming attack on this player, without granting healing, hits or rewards', () => {
  const { p, f, motion, see } = atLake();
  const foe = actor('m1', 'wisp', pt(origin.x, origin.z - 5), 20);
  foe.warn = f.tick + 8;
  f.aimed = [foe.id];
  const hp = p.hp;
  motion.press(1, { ...neutral(), keys: key.slash }, 1000, f, p, [foe]);
  expect(see(1016).anim).toBe('guard');
  expect(p.hp).toBe(hp);
  expect(f.events).toEqual([]);
  motion.receive({ ...f, ack: 1 }, p, 1100);
  motion.press(2, { ...neutral(), keys: key.slash }, 1101, { ...f, aimed: [] }, p, [foe]);
  expect(see(1116).anim).toBe('slash_1');
});

it('ignores a stale action after a reconnect, death or failed socket send', () => {
  const { p, f, motion, see, press } = atLake();
  press(key.slash, 0);
  expect(see(1020)).toBe(p);
  press(key.dash);
  motion.reset();
  expect(see(1030)).toBe(p);
  motion.receive(f, p, 1100);
  motion.press(3, { ...neutral(), keys: key.slash }, 1120, f, p, []);
  motion.receive({ ...f, dead: 100 }, p, 1140);
  expect(see(1145)).toBe(p);
  motion.press(4, { ...neutral(), keys: key.slash }, 1410, f, p, []);
  expect(see(1420)).toBe(p);
});
