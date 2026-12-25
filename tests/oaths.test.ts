import { describe, expect, it } from 'vitest';
import { devour } from '../src/game/arsenal';
import { BOUND, OATH, OATH_ORDER, OFFER, PLAYER, SOUL, SWORN, VOLLEY } from '../src/game/config';
import { powerOf } from '../src/game/progression';
import { haste } from '../src/game/signs';
import type { GameEvent, OathId } from '../src/game/types';
import { strikePlayer } from '../src/game/vitals';
import type { World } from '../src/game/world';
import { Field, only } from './field';

const worldOf = (field: Field) =>
  ({ state: field.state, events: [] as GameEvent[], arsenal: { surplus: 0, manifestLeft: 0 }, lastId: 9000 }) as unknown as World;

function asked(oath: OathId, x = 0, z = 0): Field {
  const field = new Field();
  Object.assign(field.state.player, { x, z, px: x, pz: z });
  field.sim.debug.offer(oath);
  return field;
}

function pledgeOf({ state }: Field) {
  const { offer } = state;
  if (!offer?.oath) expect.fail('no black lotus is open');
  return offer.oath;
}

function stand(field: Field, { x, z }: { x: number; z: number }): void {
  Object.assign(field.state.player, { x, z, px: x, pz: z, vx: 0, vz: 0 });
}

const sworn = (oath: OathId) => {
  const field = new Field();
  field.sim.debug.swear(oath);
  field.sim.drainEvents();
  return field;
};

describe('the black lotus', () => {
  it('never opens early in a run, nor in every offer, and not again once he has sworn', () => {
    const count = (wave: number, oath: OathId | null) => {
      let opened = 0;
      for (let seed = 0; seed < 60; seed++) {
        const field = new Field({ seed });
        Object.assign(field.state.wave, { number: wave });
        field.state.oath = oath;
        field.sim.debug.offer();
        if (field.state.offer?.oath) opened++;
      }
      return opened;
    };
    expect(count(OATH.from - 1, null)).toBe(0);
    expect(count(OATH.from, null)).toBeGreaterThan(15);
    expect(count(OATH.from, null)).toBeLessThan(45);
    expect(count(OATH.from + 10, 'frail')).toBe(0);
  });

  it('stands clear of him and of the others, wherever he is', () => {
    for (let i = 0; i < 60; i++) {
      const angle = i * 2.4;
      const distance = (i / 60) * 14.5;
      const field = asked('frail', Math.sin(angle) * distance, Math.cos(angle) * distance);
      const { player, offer } = field.state;
      const { x, z } = pledgeOf(field);
      expect(Math.hypot(x - player.x, z - player.z)).toBeGreaterThan(OFFER.radius + PLAYER.radius);
      for (const lotus of offer!.lotuses) expect(Math.hypot(x - lotus.x, z - lotus.z)).toBeGreaterThan(OFFER.radius * 2);
    }
  });

  it('takes his oath once he has stood in it long enough, and leaves him time for a gift', () => {
    const field = asked('hunted');
    field.run(OFFER.closes - 3);
    stand(field, pledgeOf(field));
    expect(only(field.run(OATH.hold - 0.1), 'sworn')).toHaveLength(0);
    expect(only(field.run(0.2), 'sworn')).toMatchObject([{ oath: 'hunted' }]);
    expect(field.state.oath).toBe('hunted');
    expect(field.state.offer?.oath).toBeNull();
    field.run(OATH.leaves - 1);
    expect(field.state.offer?.lotuses).toHaveLength(3);
    field.enter(1);
    expect(only(field.run(OFFER.hold + 0.1), 'blessing')).toHaveLength(1);
  });

  it('lets him go if he only runs through, and closes with the others', () => {
    const field = asked('frail');
    field.run(OFFER.opens);
    stand(field, pledgeOf(field));
    field.run(OATH.hold * 0.6);
    stand(field, { x: 0, z: 0 });
    field.run(OATH.hold);
    expect(pledgeOf(field).held).toBe(0);
    field.enter(0);
    field.run(OFFER.hold + 0.1);
    expect(field.state.offer).toBeNull();
    expect(field.state.oath).toBeNull();
  });
});

describe('an oath', () => {
  it('is one for the whole run, and is gone with it', () => {
    for (const first of OATH_ORDER) {
      const field = sworn(first);
      for (const other of OATH_ORDER) field.sim.debug.swear(other);
      expect(only(field.sim.drainEvents(), 'sworn')).toHaveLength(0);
      expect(field.state.oath).toBe(first);
      field.sim.startRun({ seed: 3 });
      const { oath, player, volley } = field.state;
      expect(oath).toBeNull();
      expect([player.maxHp, player.dashCooldown, volley.cooldown]).toEqual([PLAYER.maxHp, PLAYER.dashCooldown, VOLLEY.cooldown]);
    }
  });

  it('Tuyet Hon: deeper cuts, and souls that hardly heal', () => {
    const [free, bound] = [new Field(), sworn('soulless')];
    expect(powerOf(worldOf(bound))).toBeCloseTo(powerOf(worldOf(free)) * SWORN.soulless.damage, 6);
    for (const field of [free, bound]) {
      field.state.player.hp = 20;
      devour(worldOf(field), 0, 1, 0, 3);
    }
    expect(free.state.player.hp).toBeCloseTo(20 + 3 * SOUL.healPerSoul, 6);
    expect(bound.state.player.hp).toBeCloseTo(20 + 3 * SOUL.healPerSoul * SWORN.soulless.heal, 6);
    for (let seed = 0; seed < 30; seed++) {
      const field = new Field({ seed });
      field.sim.debug.swear('soulless');
      field.sim.debug.offer();
      expect(field.state.offer!.lotuses.map(({ blessing }) => blessing)).not.toContain('lotus');
    }
  });

  it('Khinh Sinh: a third of his health for shorter waits, whatever gifts come before or after', () => {
    const [before, after] = [new Field(), new Field()];
    before.sim.debug.bless('gale');
    before.sim.debug.bless('swords');
    before.sim.debug.swear('frail');
    after.sim.debug.swear('frail');
    after.sim.debug.bless('gale');
    after.sim.debug.bless('swords');
    const waits = ({ state }: Field) => [state.player.dashCooldown, state.volley.cooldown];
    expect(waits(before)).toEqual(waits(after));
    expect(waits(sworn('frail'))[0]).toBeCloseTo(PLAYER.dashCooldown * SWORN.frail.cooldown, 6);
    const { player } = sworn('frail').state;
    expect(player.maxHp).toBe(Math.round(PLAYER.maxHp * SWORN.frail.health));
    expect(player.hp).toBe(player.maxHp);
    const clad = new Field();
    clad.state.player.mail = clad.state.player.maxHp * BOUND.mail.most;
    clad.sim.debug.swear('frail');
    expect(clad.state.player.mail).toBeCloseTo(clad.state.player.maxHp * BOUND.mail.most, 6);
  });

  it('Chieu Ma: souls count twice for the blades, and foes are quicker and hit harder', () => {
    const [free, bound] = [new Field(), sworn('hunted')];
    for (const field of [free, bound]) devour(worldOf(field), 0, 1, 0, 2);
    expect(bound.state.soul.gauge).toBe(free.state.soul.gauge * SWORN.hunted.souls);
    expect(haste(worldOf(bound))).toBeCloseTo(SWORN.hunted.haste, 6);
    for (const field of [free, bound]) strikePlayer(worldOf(field), 'husk', 20, 0, 1);
    const lost = ({ state }: Field) => state.player.maxHp - state.player.hp;
    expect([lost(free), lost(bound)]).toEqual([20, 20 * SWORN.hunted.wounds]);
  });
});
