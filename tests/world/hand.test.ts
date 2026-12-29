import { expect, it } from 'vitest';
import { freshHero } from '../../src/world/build';
import { key } from '../../src/world/protocol';
import { Zone } from '../../src/world/zone';
import { actor } from '../../src/world/hits';
import { origin } from '../../src/world/shore';
import { SLASH } from '../../src/game/config';

it.each([[true, 6, true], [false, 6, false], [true, 7, false], [true, 0, true]])(
  'area %s remembers a dash %i ticks early (%s)', (preview, early, accepted) => {
    const z = new Zone('lake','test',preview);
    const p = z.join('a',freshHero('An'));
    p.auto = false;
    p.lastInput = 0;
    p.dash = 1 + early;
    p.input = {x:1,z:0,keys:key.dash};
    for (let t=0; t<early; t++) {
      z.step();
      expect(p.anim).not.toBe('dash');
    }
    z.step();
    expect(p.anim === 'dash').toBe(accepted);
    expect(z.events.filter(e=>e.type==='dash')).toHaveLength(accepted?1:0);
    if (accepted) expect(p.x).toBeGreaterThan(origin.x);
  },
);

it('forgets a queued dash on a dropped session', () => {
  const z = new Zone('lake','test',true);
  const p = z.join('a',freshHero('An'));
  p.lastInput=0;p.dash=5;p.input.keys=key.dash;
  z.step();p.session=false;z.step();p.session=true;
  for(let i=0;i<8;i++) z.step();
  expect(p.anim).not.toBe('dash');
});

it('plays a single arc at the hand, even if the confirmation comes before or after', async () => {
  const { SwingLead, kick, tremble } = await import('../../src/world/hand');
  const p = actor('p','ronin',origin,120);
  p.anim='slash_3n';p.until=30;
  const lead = new SwingLead();
  expect(lead.draw(p,origin,SLASH.hitAt-0.01,100)).toBeUndefined();
  const swing=lead.draw(p,origin,SLASH.hitAt,116)!;
  expect(swing).toMatchObject({type:'swing',amount:3,form:'narrow'});
  expect(lead.draw(p,origin,0.5,133)).toBeUndefined();
  expect(lead.receive([{ ...swing, remote:true }, swing, { ...swing, type:'hit' }, swing],200)).toMatchObject([{remote:true},{type:'hit'}]);
  lead.reset();
  expect(lead.receive([swing],300)).toEqual([swing]);
  expect(lead.draw(p,origin,0.4,325)).toBeUndefined();
  lead.reset();
  expect(lead.draw({...p,anim:'guard'},origin,0.9,400)).toBeUndefined();
  expect(kick(0.04,'off',true)).toBe(0);
  expect(kick(0.04,'full',false)).toBe(0);
  expect(kick(0.04,'soft',true)).toBeGreaterThan(0);
  expect(kick(0.14,'full',true)).toBe(0);
  // A blow that shakes the ground pushes nobody, and the other way round.
  const quake = { seconds: 0.32 };
  const swings = [...Array(20).keys()].map((i) => Math.abs(tremble(i / 60, 'full', true, quake)));
  expect(Math.max(...swings)).toBeGreaterThan(0.02);
  expect(Math.max(...swings)).toBeLessThan(0.055);
  for (const [age, shake, looks, how] of [[0.1, 'off', true, quake], [0.1, 'full', false, quake], [0.32, 'full', true, quake], [0.1, 'full', true, { ...quake, push: 0.1 }]] as const) expect(tremble(age, shake, looks, how)).toBe(0);
  expect(Math.abs(tremble(0.02, 'soft', true, quake))).toBeLessThan(Math.abs(tremble(0.02, 'full', true, quake)));
});
