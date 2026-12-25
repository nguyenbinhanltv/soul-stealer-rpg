import { describe, expect, it } from 'vitest';
import { BIOME_ORDER, LANTERNS, TICK } from '../src/game/config';
import { turnBetween } from '../src/game/math';
import type { AttackId, BiomeId } from '../src/game/types';
import type { Enemy } from '../src/game/world';
import { Field, only } from './field';

/** Ticks on which an attack warned about the ground, and what came of it. */
function watchAttack(field: Field, enemy: Enemy) {
  const { player, telegraphs } = field.state;
  let warned = 0;
  let windup = 0;
  let gaps = 0;
  let hurtAt = -1;
  let last = { time: 0, duration: 0, shape: '', radius: 0 };
  const events = field.until(() => {
    const warning = telegraphs.find((other) => other.ownerId === enemy.id);
    if (enemy.anim === 'windup') {
      windup++;
      if (!warning) gaps++;
    }
    if (warning) {
      warned++;
      last = { time: warning.time, duration: warning.duration, shape: warning.shape, radius: warning.radius };
    }
    if (player.hp < player.maxHp && hurtAt < 0) hurtAt = field.state.tick;
    return enemy.anim === 'recover';
  });
  return { warned, windup, gaps, hurtAt, last, events };
}

describe('rising', () => {
  it('cannot be hit at first, and does no harm until it stands', () => {
    const field = new Field();
    const id = field.sim.debug.spawn('husk', 0, 1.6);
    const husk = field.state.enemies[0];
    expect(husk).toMatchObject({ id, anim: 'spawn' });
    const early = field.run(husk.animDuration * 0.45);
    expect(only(early, 'hit')).toHaveLength(0);
    const rest = field.until(() => husk.anim !== 'spawn');
    expect(only(rest, 'enemyAttack')).toHaveLength(0);
    expect(only(rest, 'hit').length).toBeGreaterThan(0);
  });
});

describe('attacks', () => {
  it.each([
    ['husk', 'claw', 'sector', 1.7],
    ['brute', 'slam', 'circle', 2.6],
  ] as const)('a %s warns for the whole of its %s and strikes when the warning is full', (kind, attack, shape, distance) => {
    const field = new Field();
    const { player } = field.state;
    field.sheathe();
    const enemy = field.enemy(kind, 0, distance);
    field.until(() => enemy.anim === 'windup');
    const seen = watchAttack(field, enemy);
    expect(seen.gaps).toBe(0);
    expect(seen.last.shape).toBe(shape);
    expect(seen.warned * TICK).toBeCloseTo(seen.last.duration, 1);
    // The last thing seen of the warning is one tick short of its end; the next tick strikes.
    expect(seen.last.duration - seen.last.time).toBeLessThan(TICK * 1.5);
    expect(only(seen.events, 'playerHit')).toHaveLength(1);
    expect(only(seen.events, 'enemyAttack')).toMatchObject([{ attack, enemyId: enemy.id }]);
    expect(player.hp).toBe(player.maxHp - Math.round(enemy.damage));
  });

  it('miss whoever has left the painted shape in time', () => {
    for (const [kind, distance] of [['husk', 1.7], ['brute', 2.6]] as const) {
      const field = new Field();
      field.sheathe();
      const enemy = field.enemy(kind, 0, distance);
      field.until(() => enemy.anim === 'windup');
      field.run(0.15);
      const events = field.until(() => enemy.anim === 'recover', 3, { moveZ: -1 });
      expect(only(events, 'enemyAttack')).toHaveLength(1);
      expect(only(events, 'playerHit')).toHaveLength(0);
      expect(only(events, 'dodge')).toHaveLength(0);
    }
  });

  it('follow him at first and then hold their direction', () => {
    const field = new Field();
    field.sheathe();
    const husk = field.enemy('husk', 0, 1.6);
    field.until(() => husk.anim === 'windup');
    field.run(husk.animDuration * 0.7, { moveX: 1 });
    const locked = husk.facing;
    field.until(() => husk.anim === 'attack', 2, { moveX: 1 });
    expect(husk.facing).toBe(locked);
    expect(Math.abs(turnBetween(locked, Math.PI))).toBeGreaterThan(0.2);
  });

  it('come from at most three at once', () => {
    const field = new Field();
    field.sheathe();
    field.sim.debug.setInvulnerable(true);
    for (let i = 0; i < 12; i++) field.enemy('husk', Math.sin(i) * 2.5, Math.cos(i) * 2.5);
    let most = 0;
    let attacks = 0;
    for (let i = 0; i < 600; i++) {
      attacks += only(field.tap(), 'enemyAttack').length;
      most = Math.max(most, field.state.enemies.filter((enemy) => enemy.anim === 'windup').length);
    }
    expect(most).toBe(3);
    expect(attacks).toBeGreaterThan(20);
  });
});

describe('a wisp', () => {
  it('keeps its distance and spits bolts', () => {
    const field = new Field();
    field.sheathe();
    const wisp = field.enemy('wisp', 0, 3);
    const events = field.run(8);
    const { player } = field.state;
    expect(Math.hypot(wisp.x - player.x, wisp.z - player.z)).toBeGreaterThan(5);
    expect(Math.hypot(wisp.x - player.x, wisp.z - player.z)).toBeLessThan(9);
    expect(wisp.y).toBeGreaterThan(0.2);
    expect(only(events, 'shoot').length).toBeGreaterThan(1);
    expect(only(events, 'playerHit').length).toBeGreaterThan(0);
  });

  it('cannot shoot through a stone lantern', () => {
    const field = new Field();
    field.sheathe();
    const [lantern] = LANTERNS;
    const away = Math.hypot(lantern.x, lantern.z);
    const [nx, nz] = [lantern.x / away, lantern.z / away];
    Object.assign(field.state.player, { x: nx * (away - 2.5), z: nz * (away - 2.5) });
    const wisp = field.enemy('wisp', nx * (away + 3), nz * (away + 3));
    wisp.speed = 0;
    const events = field.run(3);
    expect(only(events, 'shoot').length).toBeGreaterThan(0);
    expect(only(events, 'playerHit')).toHaveLength(0);
    for (const end of only(events, 'projectileEnd')) expect(Math.hypot(end.x - lantern.x, end.z - lantern.z)).toBeLessThan(1);
  });
});

describe('interrupting', () => {
  it('stops a husk in the middle of its attack, but not again and again', () => {
    const field = new Field();
    const husk = field.enemy('husk', 0, 1.6);
    husk.hp = husk.maxHp = 1e6;
    let hurt = 0;
    let attacks = 0;
    let before: string = husk.anim;
    for (let i = 0; i < 60 * 12; i++) {
      attacks += only(field.tap(), 'enemyAttack').length;
      if (husk.anim === 'hurt' && before !== 'hurt') hurt++;
      before = husk.anim;
    }
    expect(hurt).toBeGreaterThan(2);
    expect(attacks).toBeGreaterThan(2);
  });

  it('takes a crush blade or a huge blow for a brute', () => {
    const field = new Field();
    const brute = field.enemy('brute', 0, 2.4);
    brute.hp = brute.maxHp = 1e6;
    field.sim.debug.setInvulnerable(true);
    const states = new Set<string>();
    for (let i = 0; i < 60 * 6; i++) {
      field.tap();
      states.add(brute.anim);
    }
    expect(states.has('hurt') || states.has('stagger')).toBe(false);
    field.arm(['crush', 1]);
    field.tap({ volley: true });
    field.until(() => brute.anim === 'stagger');
    expect(field.state.telegraphs).toHaveLength(0);
  });
});

describe('bodies', () => {
  it('keep apart', () => {
    const field = new Field();
    field.sheathe();
    field.sim.debug.setInvulnerable(true);
    const crowd = Array.from({ length: 10 }, (_, i) => field.enemy('husk', 4 + Math.sin(i) * 0.4, 4 + Math.cos(i) * 0.4));
    field.run(4);
    let closest = Infinity;
    for (const a of crowd) for (const b of crowd) if (a !== b) closest = Math.min(closest, Math.hypot(a.x - b.x, a.z - b.z));
    expect(closest).toBeGreaterThan(0.6);
  });

  it('make room when one rises right where he stands', () => {
    for (const kind of ['husk', 'wisp', 'brute', 'warden'] as const) {
      const field = new Field();
      const { player } = field.state;
      field.sheathe();
      field.sim.debug.setInvulnerable(true);
      const { id } = field.enemy(kind, player.x, player.z);
      field.run(2);
      const body = field.state.enemies.find((enemy) => enemy.id === id);
      expect(Math.hypot((body?.x ?? 0) - player.x, (body?.z ?? 0) - player.z)).toBeGreaterThan(0.6);
    }
  });

  it('walk round the lanterns', () => {
    const [lantern] = LANTERNS;
    const away = Math.hypot(lantern.x, lantern.z);
    for (const aside of [-0.3, 0, 0.3]) {
      const field = new Field();
      field.sheathe();
      field.sim.debug.setInvulnerable(true);
      const angle = Math.atan2(lantern.x, lantern.z) + aside / away;
      const husk = field.enemy('husk', Math.sin(angle) * (away + 3.5), Math.cos(angle) * (away + 3.5));
      field.until(() => Math.hypot(husk.x, husk.z) < 3, 5);
    }
  });
});

describe('the warden', () => {
  const summon = (biome: BiomeId, seed = 1) => {
    const field = new Field({ seed, biome });
    field.sheathe();
    field.sim.debug.setInvulnerable(true);
    const warden = field.enemy('warden', 0, -7);
    return { field, warden };
  };

  it('warns of every cleave and leap, and gives time to leave', () => {
    for (const biome of BIOME_ORDER) {
      const { field, warden } = summon(biome);
      let since = 0;
      for (let i = 0; i < 60 * 60; i++) {
        field.tap();
        const warning = field.state.telegraphs.find((other) => other.ownerId === warden.id);
        if (warden.anim === 'windup' && (warden.attack === 'cleave' || warden.attack === 'leap')) {
          since++;
          expect(warning?.shape).toBe(warden.attack === 'cleave' ? 'sector' : 'circle');
          expect(warning?.duration).toBeGreaterThan(warden.attack === 'cleave' ? 0.5 : 0.85);
        }
      }
      expect(since).toBeGreaterThan(200);
    }
  });

  it('leaps in an arc onto the marked spot and sends out a ring', () => {
    const { field, warden } = summon('spring');
    let top = 0;
    let spot = { x: 0, z: 0 };
    let landed = false;
    for (let i = 0; i < 60 * 60 && !landed; i++) {
      const [warning] = field.state.telegraphs;
      if (warning && warden.attack === 'leap') spot = { x: warning.x, z: warning.z };
      top = Math.max(top, warden.y);
      landed = only(field.tap({ moveX: Math.sin(i / 60) }), 'groundImpact').some((impact) => impact.hostile);
    }
    expect(landed).toBe(true);
    expect(top).toBeGreaterThan(3.5);
    expect(warden.y).toBe(0);
    expect(Math.hypot(warden.x - spot.x, warden.z - spot.z)).toBeLessThan(0.2);
    expect(field.state.shockwaves.some((ring) => ring.hostile)).toBe(true);
  });

  it('roars at half health, unhurt, and fights on in its second phase', () => {
    const { field, warden } = summon('autumn');
    field.sim.debug.hurtBoss(0.6);
    const events = field.until(() => warden.attack === 'roar', 3);
    expect(only(events, 'bossPhase')).toHaveLength(1);
    expect(field.state.boss?.phase).toBe(2);
    const { hp } = warden;
    field.arm(['pierce', 3], ['slash', 3]);
    expect(warden.hp).toBeLessThanOrEqual(hp);
    let attacks: AttackId[] = [];
    for (let i = 0; i < 60 * 40; i++) attacks = attacks.concat(only(field.tap(), 'enemyAttack').map((event) => event.attack));
    expect(attacks).toContain('summon');
    expect(attacks).toContain('barrage');
    expect(attacks.filter((attack) => attack === 'roar')).toHaveLength(0);
  });

  it('cannot be hurt while it roars', () => {
    const { field, warden } = summon('spring');
    field.arm(['pierce', 3]);
    field.sim.debug.hurtBoss(0.6);
    field.until(() => warden.attack === 'roar' && warden.anim === 'attack', 3);
    const { hp } = warden;
    Object.assign(field.state.volley, { phase: 'ready', cooldownLeft: 0 });
    field.tap({ volley: true });
    field.until(() => warden.attack !== 'roar', 3);
    expect(warden.hp).toBe(hp);
  });

  it('pours fire over the pond twice in summer, the second time sooner', () => {
    const { field, warden } = summon('summer');
    const windup: { encore: boolean; duration: number }[] = [];
    for (let i = 0; i < 60 * 60; i++) {
      for (const event of only(field.tap({ moveX: Math.sin(i / 60) }), 'enemyWindup')) {
        if (event.attack === 'barrage') windup.push({ encore: warden.encore, duration: event.duration });
      }
      field.state.projectiles.length = 0;
    }
    expect(windup.length).toBeGreaterThan(5);
    windup.forEach(({ encore, duration }, i) => {
      expect(encore).toBe(i % 2 === 1);
      if (encore) expect(duration).toBeLessThan(windup[i - 1].duration * 0.8);
    });
  });

  it('answers every cut in autumn with one from the other side', () => {
    const { field, warden } = summon('autumn');
    const cuts: boolean[] = [];
    for (let i = 0; i < 60 * 60; i++) {
      const { player } = field.state;
      // Stay close, so that it has reason to cut.
      Object.assign(player, { x: warden.x + 2.5, z: warden.z });
      if (only(field.tap(), 'enemyAttack').some((event) => event.attack === 'cleave')) cuts.push(warden.encore);
      if (warden.attack === null) expect(warden.encore && warden.anim === 'windup').toBe(false);
    }
    expect(cuts.length).toBeGreaterThan(5);
    cuts.forEach((encore, i) => expect(encore).toBe(i % 2 === 1));
  });

  it('hops in winter before it comes down with its full weight', () => {
    const { field } = summon('winter');
    const landings: { radius: number; rings: number }[] = [];
    for (let i = 0; i < 60 * 60; i++) {
      for (const impact of only(field.tap({ moveX: Math.sin(i / 60) }), 'groundImpact')) {
        const rings = field.state.shockwaves.filter((ring) => ring.hostile && ring.radius < 1).length;
        if (impact.hostile) landings.push({ radius: impact.radius, rings });
      }
    }
    expect(landings.length).toBeGreaterThan(5);
    landings.forEach(({ radius, rings }, i) => {
      const isHop = i % 2 === 0;
      expect(radius).toBe(isHop ? 2.5 : 3.4);
      expect(rings).toBe(isHop ? 0 : 1);
    });
  });

  it('loses its balance to crush blades and is wide open to their way home', () => {
    const { field, warden } = summon('spring');
    warden.hp = warden.maxHp = 1e7;
    field.arm(['crush', 5], ['crush', 5]);
    const damage = { steady: 0, open: 0 };
    let staggered = 0;
    for (let i = 0; i < 60 * 60; i++) {
      const { anim } = warden;
      const cuts = only(field.tap({ volley: true }), 'hit').filter((hit) => hit.source === 'recall');
      if (warden.anim === 'stagger') staggered++;
      // The blow that breaks its balance does not profit from it yet.
      if (cuts.length > 0 && warden.anim === anim) damage[anim === 'stagger' ? 'open' : 'steady'] = cuts[0].damage;
    }
    expect(staggered / 60).toBeGreaterThan(1);
    expect(staggered / 60).toBeLessThan(12);
    expect(damage.open / damage.steady).toBeCloseTo(1.35, 2);
  });

  it('leaves gaps to stand in when it fires rings', () => {
    const { field, warden } = summon('autumn');
    field.until(() => warden.attack === 'barrage' && warden.anim === 'attack', 60);
    field.tap();
    const angles = field.state.projectiles.map((bolt) => Math.atan2(bolt.vx, bolt.vz)).sort((a, b) => a - b);
    expect(angles.length).toBeGreaterThan(8);
    const gaps = angles.map((angle, i) => (i === 0 ? angle - angles[angles.length - 1] + Math.PI * 2 : angle - angles[i - 1]));
    const wide = gaps.filter((gap) => gap > 0.6);
    expect(wide).toHaveLength(3);
    // Five metres out, a gap is wider than the ronin and a bolt together, with room to spare.
    for (const gap of wide) expect(gap * 5).toBeGreaterThan(3);
  });
});
