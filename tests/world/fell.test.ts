import { expect, it } from 'vitest';
import { HuntRoom } from '../../server/world/huntRoom';
import { Interest } from '../../server/world/interest';
import { speakers } from '../../src/i18n';
import { reader, wordFrame } from '../../src/ui/words';
import { freshHero } from '../../src/world/build';
import type { Fighter } from '../../src/world/hits';
import { HZ, type Pose } from '../../src/world/protocol';
import { textOf } from '../../src/world/say';
import { camps, offset, places, trees } from '../../src/world/shore';
import { fellTo } from '../../src/world/warden';
import { decodeFrame, encodeFrame } from '../../src/world/wire';
import { Zone } from '../../src/world/zone';

/** What the page of this one reads, after the way over the wire. */
function told(z: Zone, p: Fighter, language: 'vi' | 'en' = 'vi') {
  const f = decodeFrame(encodeFrame(new Interest().frame(z, p, 0)) as Uint8Array);
  wordFrame(f, reader(speakers[language], p.hero));
  return f.fallen;
}
function falls(z: Zone, p: Fighter) {
  p.auto = false;
  p.hp = 1;
  for (let i = 0; i < 8 * HZ && p.hp; i++) z.step();
  expect(p.dead).toBeGreaterThan(z.t);
}
function meet(kind: Pose['kind'], preview: boolean) {
  const z = new Zone('shore', 'fell', preview);
  z.mobs.clear();
  const at = kind === 'warden' ? places.boss : camps[0],
    p = z.join('a', freshHero('An'), offset(at, 0, 1.5));
  if (kind === 'warden') expect(z.summon(p.id)).toBe(true);
  else z.spawn(kind as 'husk', at);
  return { z, p };
}

it.each([
  ['husk', 'Xác đuối · Cào · Đỡ khi quạt khép', 'Drowned Husk · A claw · Parry as the fan closes'],
  ['wisp', 'Ma đèn · Đạn hồn · Lướt lúc vòng khép', 'Lantern Wisp · A soul shot · Dash as the ring closes'],
  ['brute', 'Thạch quỷ · Nện đất · Ra sau lưng', 'Thạch Quỷ (Stone Demon) · A ground slam · Get behind it'],
  ['warden', 'Thạch Vệ · Quét rộng · Lướt qua mép quạt', 'Thạch Vệ (Stone Guard) · A wide sweep · Dash past the edge of the fan'],
] as const)('tells whoever a %s has felled whose blow it was and the way out of it, in every area', (kind, vi, en) => {
  for (const preview of [false, true]) {
    const { z, p } = meet(kind, preview);
    expect(told(z, p)).toBeUndefined();
    falls(z, p);
    expect(told(z, p)).toBe(vi);
    expect(told(z, p, 'en')).toBe(en);
    // Nobody else reads of it, and it is gone when he is back.
    expect(told(z, z.join('b', freshHero('Bình'), p))).toBeUndefined();
    z.t = p.dead;
    expect(z.respawn(p, false)).toBe(true);
    expect(told(z, p)).toBeUndefined();
  }
});

it('names Quỷ Môn only once', () => {
  expect(textOf(fellTo({ kind: 'gate' } as Pose)!)).toBe('Quỷ Môn quét dọc · Lướt ngang qua mép');
});

it('says so as well of bamboo that nobody has cut', () => {
  const z = new Zone('shore', 'fell');
  z.mobs.clear();
  const p = z.join('a', freshHero('An'), offset(trees[0], 0, 3));
  Object.assign(z.stalks[0], { angle: 0, owner: '', lands: z.t + 5 });
  falls(z, p);
  expect(told(z, p)).toBe('Tre đổ · Lướt ngang');
  expect(told(z, p, 'en')).toBe('Falling bamboo · Dash sideways');
});

it('keeps silent on a hunt, where whoever falls lies there until the stage is cleared', () => {
  const { zone: z } = new HuntRoom({ id: 'trail', grade: 1, number: 1, members: ['a'] }, 0),
    p = z.join('a', freshHero('An'));
  z.step();
  z.spawn('husk', offset(p, 0, 1.5));
  falls(z, p);
  expect(told(z, p)).toBeUndefined();
});
