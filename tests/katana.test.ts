import { describe, expect, it } from 'vitest';
import { ARENA, LANTERNS, PLAYER, RANK_BONUS, SLASH, SOUL, TICK } from '../src/game/config';
import { turnBetween } from '../src/game/math';
import { Field, only } from './field';

describe('moving', () => {
  it('reaches running speed at once and keeps to it', () => {
    const field = new Field();
    field.run(0.2, { moveZ: 1 });
    expect(field.state.player.vz).toBeCloseTo(PLAYER.speed);
    expect(field.state.player.action).toBe('run');
    field.run(0.2);
    expect(field.state.player.vz).toBe(0);
    expect(field.state.player.action).toBe('idle');
  });

  it('stays inside the pond and outside the lanterns', () => {
    const field = new Field();
    const { player } = field.state;
    let farthest = 0;
    let closest = Infinity;
    for (let i = 0; i < 16; i++) {
      const angle = 0.03 + (i / 16) * Math.PI * 2;
      Object.assign(player, { x: 0, z: 0 });
      for (let t = 0; t < 200; t++) {
        field.tap({ moveX: Math.sin(angle), moveZ: Math.cos(angle), dash: t % 60 === 0 });
        farthest = Math.max(farthest, Math.hypot(player.x, player.z));
        for (const { x, z, radius } of LANTERNS) closest = Math.min(closest, Math.hypot(player.x - x, player.z - z) - radius);
      }
      expect(Math.hypot(player.x, player.z)).toBeCloseTo(ARENA.radius - PLAYER.radius, 1);
    }
    expect(farthest).toBeLessThanOrEqual(ARENA.radius);
    expect(closest).toBeGreaterThanOrEqual(PLAYER.radius - 1e-9);
  });

  it('turns quickly but never in one jump', () => {
    const field = new Field();
    const { player } = field.state;
    field.run(0.5, { moveZ: 1 });
    let before = player.facing;
    for (let i = 0; i < 30; i++) {
      field.tap({ moveZ: -1 });
      expect(Math.abs(player.facing - before)).toBeLessThan(0.4);
      before = player.facing;
    }
    expect(Math.abs(turnBetween(player.facing, Math.PI))).toBeLessThan(0.05);
  });
});

describe('katana', () => {
  it('starts by itself when an enemy comes close and chains three slashes', () => {
    const field = new Field();
    // Too heavy for the third to send it flying.
    field.dummy('brute', 0, 2);
    const slashes = only(field.run(2), 'slash');
    expect(slashes.map((slash) => slash.combo).slice(0, 4)).toEqual([0, 1, 2, 0]);
    expect(slashes.every((slash) => !slash.burst)).toBe(true);
  });

  it('leaves enemies out of reach alone', () => {
    const field = new Field();
    const husk = field.dummy('husk', 0, 0);
    husk.z = SLASH.triggerRange + husk.radius + 0.1;
    expect(only(field.run(1), 'slash')).toHaveLength(0);
  });

  it('starts the combo over after a pause', () => {
    const field = new Field();
    const husk = field.dummy('husk', 0, 2);
    field.until(() => field.state.player.combo === 1);
    husk.z = 12;
    field.run(1.5);
    husk.z = 2;
    expect(only(field.run(0.2), 'slash')[0].combo).toBe(0);
  });

  it('lands at its appointed moment, on everything in the arc', () => {
    const field = new Field();
    const front = field.dummy('husk', 0, 2);
    const side = field.dummy('husk', 1.8, 1.2);
    const behind = field.dummy('husk', 0, -2.4);
    const events = field.until(() => field.state.player.slashLanded);
    const [slash] = only(events, 'slash');
    expect(field.state.player.actionTime).toBeCloseTo(slash.duration * SLASH.hitAt, 1);
    const struck = only(events, 'hit').map((hit) => hit.enemyId);
    expect(struck.sort()).toEqual([front.id, side.id].sort());
    expect(behind.hp).toBe(behind.maxHp);
  });

  it('hits harder and faster with fervor, rank and more blades', () => {
    const field = new Field();
    const { player, soul, rank } = field.state;
    field.tap();
    expect(player.attackSpeed).toBeCloseTo(1);
    expect(player.damageMul).toBeCloseTo(1);
    soul.fervor = 1;
    rank.index = 2;
    field.tap();
    expect(player.attackSpeed).toBeCloseTo(1 + SOUL.attackSpeed, 1);
    expect(player.damageMul).toBeCloseTo((1 + SOUL.damage) * (1 + 2 * RANK_BONUS.damage), 1);
    const before = player.damageMul;
    field.sim.debug.grantBlade('crush', 3);
    field.tap();
    expect(player.damageMul).toBeGreaterThan(before);
  });

  it('deals the damage its multiplier promises, twice that on a critical hit', () => {
    const field = new Field({ seed: 5 });
    field.dummy('brute', 0, 2);
    const hits = only(field.run(30), 'hit');
    const normal = new Set(hits.filter((hit) => !hit.crit).map((hit) => hit.damage));
    const critical = new Set(hits.filter((hit) => hit.crit).map((hit) => hit.damage));
    expect([...normal].sort((a, b) => a - b)).toEqual(SLASH.comboMul.map((mul) => Math.round(SLASH.damage * mul)));
    for (const damage of critical) expect(SLASH.comboMul.map((mul) => Math.round(SLASH.damage * mul * SLASH.critMul))).toContain(damage);
    expect(critical.size).toBeGreaterThan(0);
    expect(hits.filter((hit) => hit.crit).length / hits.length).toBeLessThan(SLASH.critChance * 2);
  });

  it('waits for the key once auto-slash is off, and then swings faster and harder', () => {
    const field = new Field();
    field.dummy('husk', 0, 2);
    expect(only(field.tap({ toggleAuto: true }), 'autoSlash')).toEqual([{ type: 'autoSlash', enabled: false }]);
    field.run(0.6);
    expect(only(field.run(1), 'slash')).toHaveLength(0);
    const [slash] = only(field.run(0.2, { slash: true }), 'slash');
    expect(slash.burst).toBe(true);
    expect(slash.duration).toBeCloseTo(SLASH.duration[0] / SLASH.burstSpeed);
    expect(field.state.player.damageMul).toBeCloseTo(SLASH.burstDamage);
  });

  it('can burst with nobody near', () => {
    const field = new Field();
    field.sheathe();
    expect(only(field.run(1, { slash: true }), 'slash').length).toBeGreaterThan(1);
  });
});

describe('dash', () => {
  it('goes the way he moves, or the way he faces, and then has to recover', () => {
    const field = new Field();
    const { player } = field.state;
    const [first] = only(field.tap({ dash: true, moveX: -1 }), 'dash');
    expect(first).toMatchObject({ dirX: -1, dirZ: 0, duration: PLAYER.dashDuration });
    field.run(PLAYER.dashDuration);
    expect(player.x).toBeLessThan(-3);
    expect(only(field.run(0.3, { dash: true }), 'dash')).toHaveLength(0);
    field.run(PLAYER.dashCooldown);
    const [second] = only(field.tap({ dash: true }), 'dash');
    expect(second.dirX).toBeCloseTo(Math.sin(player.facing));
  });

  it('cuts a slash short', () => {
    const field = new Field();
    field.dummy('husk', 0, 2);
    field.until(() => field.state.player.action === 'slash');
    field.tap({ dash: true, moveX: 1 });
    expect(field.state.player.action).toBe('dash');
  });

  it('is remembered when the key comes a moment too early', () => {
    const field = new Field();
    field.tap({ dash: true });
    field.run(PLAYER.dashCooldown - 0.12);
    field.tap({ dash: true });
    expect(only(field.run(0.2), 'dash')).toHaveLength(1);
  });

  it('makes attacks miss: one dodge each, no harm, and a little fervor', () => {
    const field = new Field();
    const { player, soul } = field.state;
    field.sheathe();
    const husk = field.enemy('husk', 0, 1.5);
    field.until(() => husk.warning !== null && husk.warning.duration - husk.warning.time < 2.5 * TICK);
    // Dashing into the claws at the last moment: only the dash itself saves him.
    const events = field.run(0.25, { dash: true, moveX: husk.x, moveZ: husk.z });
    expect(only(events, 'dodge')).toHaveLength(1);
    expect(only(events, 'playerHit')).toHaveLength(0);
    expect(player.hp).toBe(player.maxHp);
    expect(soul.fervor).toBeGreaterThan(0.03);
  });

  it('protects for exactly the promised time', () => {
    const field = new Field();
    field.tap({ dash: true });
    const { player } = field.state;
    expect(player.invulnLeft).toBeCloseTo(PLAYER.dashInvuln);
    field.run(PLAYER.dashInvuln - TICK * 2);
    expect(player.invulnLeft).toBeGreaterThan(0);
    field.run(TICK * 3);
    expect(player.invulnLeft).toBe(0);
  });
});

describe('being hit', () => {
  it('hurts, pushes him away and protects him for a moment', () => {
    const field = new Field();
    const { player } = field.state;
    field.sheathe();
    const husk = field.enemy('husk', 0, 1.5);
    const [hit] = only(field.until(() => player.hp < player.maxHp), 'playerHit');
    expect(hit.damage).toBe(Math.round(husk.damage));
    expect(player.hp).toBe(player.maxHp - hit.damage);
    expect(player.invulnLeft).toBeCloseTo(PLAYER.hurtInvuln);
    expect(hit.dirZ).toBeLessThan(0);
    field.enemy('husk', 0.5, 1.5);
    field.enemy('husk', -0.5, 1.5);
    expect(only(field.run(PLAYER.hurtInvuln - 0.05), 'playerHit')).toHaveLength(0);
  });

  it('ends the run when health runs out, and the pond lives on', () => {
    const field = new Field();
    const { state } = field;
    field.sheathe();
    state.player.hp = 5;
    const husk = field.enemy('husk', 0, 1.5);
    const events = field.until(() => state.phase === 'dead');
    expect(only(events, 'playerDeath')).toHaveLength(1);
    expect(state.player).toMatchObject({ hp: 0, action: 'dead' });
    const { time, stats } = state;
    const runTime = stats.time;
    const after = field.run(5);
    expect(only(after, 'enemyAttack')).toHaveLength(0);
    expect(state.telegraphs).toHaveLength(0);
    expect(state.time).toBeGreaterThan(time + 4.9);
    expect(stats.time).toBe(runTime);
    expect(state.player.hp).toBe(0);
    // Whoever struck him down has turned away.
    expect(husk.anim).toBe('idle');
    expect(Math.hypot(husk.x - state.player.x, husk.z - state.player.z)).toBeGreaterThan(5);
  });

  it('leaves his blades planted around him, wherever they were', () => {
    const field = new Field();
    const { state } = field;
    field.sheathe();
    field.arm(['slash', 2], ['pierce', 3], ['crush', 1], ['slash', 4]);
    field.dummy('husk', 0, -6);
    field.tap({ volley: true });
    field.until(() => state.blades.some((blade) => blade.phase === 'flight'), 2);
    state.player.hp = 1;
    const husk = field.enemy('husk', 0, 1.3);
    husk.hp = husk.maxHp = 1e6;
    field.until(() => state.phase === 'dead', 5);
    field.run(5);
    for (const blade of state.blades) {
      expect(blade.phase).toBe('hold');
      expect(Math.hypot(blade.x - state.player.x, blade.z - state.player.z)).toBeCloseTo(1.6, 1);
      expect(blade.dy).toBeLessThan(-0.95);
    }
  });
});
