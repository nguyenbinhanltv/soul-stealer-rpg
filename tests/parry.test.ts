import { describe, expect, it } from 'vitest';
import { ARENA, isBoss, PARRY, SLASH, TICK } from '../src/game/config';
import type { BossMind } from '../src/game/enemies/boss';
import type { AttackId, EnemyKind, GameEvent } from '../src/game/types';
import type { Enemy } from '../src/game/world';
import { Field, only } from './field';

/** Somebody who is about to strike him, who stands at the middle with nothing but his sword. */
function duel(kind: EnemyKind, away: number, seed = 1) {
  const field = new Field({ seed });
  field.sheathe();
  field.state.blades.length = 0;
  const { player } = field.state;
  Object.assign(player, { x: 0, z: 0, facing: Math.PI, autoSlash: false, home: false });
  const foe = field.enemy(kind, 0, away) as Enemy;
  return { field, player, foe };
}

/** Lets time pass until the blow is due within this many seconds. */
function untilDue({ field, player, foe }: ReturnType<typeof duel>, seconds: number, attack?: AttackId) {
  field.until(() => player.threatId === foe.id && player.threatIn <= seconds + 1e-6 && (!attack || foe.attack === attack), 30);
}

const landed = (events: readonly GameEvent[]) => only(events, 'playerHit').length;

describe('the answering blade', () => {
  it('applies the stance only to practice and charges the third distinct guard',()=>{
    for (const stance of ['Guard','Edge'] as const) {
      const fight=duel('husk',1.8);
      const {field,foe}=fight;
      foe.hp=foe.maxHp=1e5;
      field.sim.debug.arts();
      field.state.stance=stance;
      for(const chain of [1,2,3]) {
        untilDue(fight,.15);
        field.tap({slash:true});
        const before=field.state.player.damageMul;
        const events=field.run(.3);
        expect(only(events,'parry')).toMatchObject([{chain}]);
        const [hit]=only(events,'hit');
        const power=(chain===3?2:1)*(stance==='Guard'?1.5:.8);
        expect(hit.damage).toBe(Math.round(SLASH.damage*SLASH.critMul*PARRY.damage*power*before));
      }
      field.sim.startRun();
      expect(field.state.stance).toBeUndefined();
    }
  });

  it('turns a claw aside if he strikes as it falls, and whoever raised it reels', () => {
    for (const late of [0.05, 0.15, 0.27]) {
      const it = duel('husk', 1.8);
      const { field, player, foe } = it;
      foe.hp = foe.maxHp = 1e5;
      untilDue(it, late);
      const events = field.tap({ slash: true });
      expect(only(events, 'guard')).toMatchObject([{ enemyId: foe.id }]);
      expect(only(events, 'slash')).toHaveLength(0);
      const then = field.run(0.3);
      expect(only(then, 'parry')).toMatchObject([{ enemyId: foe.id, attack: 'claw' }]);
      expect(landed(then)).toBe(0);
      expect(only(then, 'hit')).toMatchObject([{ enemyId: foe.id, source: 'parry', crit: true }]);
      expect(foe.anim).toBe('stagger');
      expect(player.hp).toBe(player.maxHp);
    }
  });

  it('comes too early, too late or not at all, and the claw finds him', () => {
    for (const press of [0.36, null]) {
      const it = duel('husk', 1.8);
      const { field, player, foe } = it;
      foe.hp = foe.maxHp = 1e5;
      // Nothing his cut does makes this one flinch.
      foe.steadyLeft = 1e3;
      untilDue(it, press ?? 0.05);
      const events = press === null ? [] : field.tap({ slash: true });
      expect(only(events, 'guard')).toHaveLength(0);
      const then = field.run(0.6);
      expect(only(then, 'parry')).toHaveLength(0);
      expect(landed(then)).toBe(1);
      expect(player.hp).toBeLessThan(player.maxHp);
    }
  });

  it('takes one press, not many', () => {
    const it = duel('husk', 1.8);
    const { field, foe } = it;
    foe.hp = foe.maxHp = 1e5;
    foe.steadyLeft = 1e3;
    const events: GameEvent[] = [];
    for (let i = 0; i < 60 * 8; i++) events.push(...field.tap({ slash: i % 8 < 4 }));
    expect(only(events, 'parry')).toHaveLength(0);
    expect(landed(events)).toBeGreaterThan(1);
  });

  it('is not what holding the key does', () => {
    const it = duel('husk', 1.8);
    const { field, foe } = it;
    foe.hp = foe.maxHp = 1e5;
    foe.steadyLeft = 1e3;
    const events: GameEvent[] = [];
    for (let i = 0; i < 60 * 8; i++) events.push(...field.tap({ slash: true }));
    expect(only(events, 'parry')).toHaveLength(0);
  });

  it('is answered with the third cut', () => {
    const it = duel('husk', 1.8);
    const { field, foe } = it;
    foe.hp = foe.maxHp = 1e5;
    untilDue(it, 0.1);
    field.tap({ slash: true });
    field.until(() => foe.anim === 'stagger', 1);
    field.tap();
    const [cut] = only(field.run(0.6, { slash: true }), 'slash');
    expect(cut.combo).toBe(2);
  });

  it('breaks the rush of an umbrella', () => {
    const it = duel('kasa', 5);
    const { field, foe } = it;
    foe.hp = foe.maxHp = 1e5;
    untilDue(it, 0.12, 'rush');
    field.tap({ slash: true });
    const events = field.run(0.4);
    expect(only(events, 'parry')).toMatchObject([{ attack: 'rush' }]);
    expect(landed(events)).toBe(0);
    expect(foe.anim).toBe('stagger');
    expect(field.state.telegraphs).toHaveLength(0);
  });

  it('is no use against what comes down on the ground', () => {
    const it = duel('brute', 2.2);
    const { field, foe } = it;
    foe.hp = foe.maxHp = 1e6;
    const events: GameEvent[] = [];
    field.until(() => foe.attack === 'slam', 10);
    for (let i = 0; i < 60 * 3; i++) {
      const [slam] = field.state.telegraphs;
      events.push(...field.tap({ slash: Boolean(slam) && slam.duration - slam.time < 0.15 }));
    }
    expect(only(events, 'parry')).toHaveLength(0);
    expect(landed(events)).toBeGreaterThan(0);
  });

  it('wears down the balance of a lord, blow by blow', () => {
    for (const [kind, attack] of [['warden', 'cleave'], ['rival', 'cut'], ['dragon', 'bite']] as const) {
      const it = duel(kind, 5, 3);
      const { field, player, foe } = it;
      foe.hp = foe.maxHp = 1e7;
      field.sim.debug.setInvulnerable(true);
      let parries = 0;
      let reeled = false;
      for (let i = 0; i < 60 * 90 && !reeled; i++) {
        // It seldom bites, so others have done their part.
        if (kind === 'dragon') (foe.mind as BossMind).poise = Math.max(70, (foe.mind as BossMind).poise);
        const away = Math.hypot(foe.x - player.x, foe.z - player.z);
        const near = kind === 'dragon' ? 4.6 : 2.4;
        // Always within reach, never further than the rim.
        if (foe.attack === null && away > near) {
          const step = Math.min(0.12, away - near) / away;
          Object.assign(player, { x: player.x + (foe.x - player.x) * step, z: player.z + (foe.z - player.z) * step });
        }
        const events = field.tap({ slash: player.threatId === foe.id && player.threatIn < 0.1 });
        parries += only(events, 'parry').filter((event) => event.attack === attack).length;
        reeled = (foe.anim as string) === 'stagger';
      }
      expect(isBoss(foe)).toBe(true);
      expect(parries).toBeGreaterThan(0);
      expect(reeled).toBe(true);
      expect(parries).toBeLessThan(9);
      expect(Math.hypot(player.x, player.z)).toBeLessThan(ARENA.radius);
    }
  });

  it('shows the blow before it is time to strike, and only while there is one', () => {
    const it = duel('husk', 1.8);
    const { field, player, foe } = it;
    foe.hp = foe.maxHp = 1e5;
    untilDue(it, PARRY.shows);
    expect(player.threatIn).toBeGreaterThan(PARRY.notice + 0.1);
    let last = player.threatIn;
    while (player.threatId) {
      field.tap();
      if (!player.threatId) break;
      expect(player.threatIn).toBeLessThan(last);
      last = player.threatIn;
    }
    expect(last).toBeLessThan(2.5 * TICK);
    untilDue(it, PARRY.shows);
    field.state.enemies.length = 0;
    field.tap();
    expect(player.threatId).toBe(0);
  });

  it('is worth less than a hit is dear', () => {
    expect(SLASH.damage * SLASH.critMul * PARRY.damage).toBeLessThan(3 * SLASH.damage);
  });
});
