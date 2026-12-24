import { describe, expect, it } from 'vitest';
import { ARENA, BIOME_ORDER, PLAYER, TICK } from '../src/game/config';
import { covers } from '../src/game/hazards';
import type { BiomeId, TelegraphState } from '../src/game/types';
import type { World } from '../src/game/world';
import { Field, only } from './field';

const SHAPES = { spring: 'circle', summer: 'line', autumn: 'line', winter: 'sector' } as const;

/** A warden about to strike with the art of its season, and a ronin somewhere on the pond. */
function call(season: BiomeId, x = 0, z = 0, seed = 1) {
  const field = new Field({ seed, biome: season });
  const { player } = field.state;
  field.sheathe();
  const warden = field.enemy('warden', 0, -7);
  field.sim.debug.hurtBoss(0.6);
  field.sim.debug.setInvulnerable(true);
  const events = field.until(() => warden.attack === 'art' && warden.anim === 'attack', 6);
  field.sim.debug.setInvulnerable(false);
  field.state.enemies.length = 1;
  Object.assign(player, { x, z, hp: player.maxHp });
  field.state.shockwaves.length = field.state.projectiles.length = 0;
  return { field, warden, player, events };
}

const inside = (field: Field, figures: readonly TelegraphState[], x: number, z: number) => {
  const w = { state: { ...field.state, player: { ...field.state.player, x, z } } } as unknown as World;
  return figures.some((figure) => covers(w, figure));
};

/** A point well inside a figure. */
const heartOf = ({ shape, x, z, facing, radius }: TelegraphState) => {
  const ahead = shape === 'circle' ? 0 : radius / 2;
  return { x: x + Math.sin(facing) * ahead, z: z + Math.cos(facing) * ahead };
};

describe.each(BIOME_ORDER)('the art of %s', (season) => {
  it('follows the roar, before anything else', () => {
    const { events } = call(season);
    const attacks = only(events, 'enemyAttack').map((event) => event.attack);
    expect(attacks.slice(attacks.indexOf('roar'))).toEqual(['roar', 'art']);
  });

  it('draws three figures of its own kind, each struck in turn, while he stands still', () => {
    const { field, warden, events } = call(season);
    const { x, z } = warden;
    field.sim.debug.setInvulnerable(true);
    const seen = [...events, ...field.until(() => warden.attack !== 'art', 6)];
    expect(only(seen, 'artDraw').map((event) => event.round)).toEqual([0, 1, 2]);
    const strikes = only(seen, 'artStrike');
    expect(strikes).toHaveLength(3);
    for (const { figures, season: from } of strikes) {
      expect(from).toBe(season);
      expect(figures.length).toBeGreaterThan(1);
      for (const figure of figures) expect(figure).toMatchObject({ shape: SHAPES[season], ownerId: warden.id });
    }
    expect(Math.hypot(warden.x - x, warden.z - z)).toBeLessThan(0.05);
    expect(field.state.telegraphs).toHaveLength(0);
  });

  it('leaves room within reach, wherever the ronin stands', () => {
    let covered = 0;
    for (const away of [2.5, 6, 10, 14.4]) {
      for (let turn = 0; turn < 8; turn++) {
        const angle = (turn / 8) * Math.PI * 2 + 0.2;
        const { field, player } = call(season, Math.sin(angle) * away, Math.cos(angle) * away, turn + 1);
        let known = 0;
        field.until(() => {
          Object.assign(player, { x: Math.sin(angle) * away, z: Math.cos(angle) * away, hp: player.maxHp });
          const fresh = field.state.telegraphs.filter((figure) => figure.id > known);
          if (fresh.length === 0) return field.state.enemies[0].attack !== 'art';
          known = Math.max(...fresh.map((figure) => figure.id));
          if (!inside(field, fresh, player.x, player.z)) return false;
          covered++;
          let nearest = Infinity;
          for (let r = 0.2; r < 6 && r < nearest; r += 0.2) {
            for (let i = 0; i < 48; i++) {
              const x = player.x + Math.sin(i / 7.64) * r;
              const z = player.z + Math.cos(i / 7.64) * r;
              if (Math.hypot(x, z) < ARENA.radius - PLAYER.radius && !inside(field, fresh, x, z)) nearest = r;
            }
          }
          // On foot, with more than a third of a second to notice.
          expect(nearest).toBeLessThan(PLAYER.speed * (fresh[0].duration - 0.35));
          return false;
        }, 6);
      }
    }
    expect(covered).toBeGreaterThan(30);
  });

  it('strikes once with each figure, however many parts of it meet', () => {
    const { field, warden, player } = call(season, 0, 2);
    field.until(() => field.state.telegraphs.length > 0);
    const [figure] = field.state.telegraphs;
    const early = field.until(() => {
      Object.assign(player, heartOf(figure));
      return figure.time >= figure.duration - TICK * 1.5;
    });
    expect(only(early, 'playerHit')).toHaveLength(0);
    const struck = field.tap();
    expect(only(struck, 'artStrike')).toHaveLength(1);
    expect(only(struck, 'playerHit').map((hit) => hit.damage)).toEqual([Math.round(warden.damage)]);
  });

  it('can be dashed through, which counts as one dodge', () => {
    const { field, player } = call(season, 0, 2);
    field.until(() => field.state.telegraphs.length > 0);
    const [figure] = field.state.telegraphs;
    field.until(() => {
      Object.assign(player, heartOf(figure));
      return figure.time >= figure.duration - 0.05;
    });
    player.dodgeLeft = 0.2;
    const events = field.run(0.1);
    expect(only(events, 'dodge')).toHaveLength(1);
    expect(only(events, 'playerHit')).toHaveLength(0);
  });

  it('breaks off when he loses his balance, and with his death', () => {
    for (const end of ['stagger', 'death'] as const) {
      const { field, warden } = call(season);
      field.until(() => field.state.telegraphs.length > 0);
      if (end === 'death') field.sim.debug.hurtBoss(1);
      else {
        if (!warden.mind) expect.fail('no boss');
        warden.mind.poise = 1e3;
        field.arm(['crush', 1]);
        field.tap({ volley: true });
        field.until(() => warden.anim === 'stagger', 3);
      }
      expect(field.state.telegraphs).toHaveLength(0);
      expect(only(field.run(1), 'artStrike')).toHaveLength(0);
    }
  });
});

describe('the bamboo of summer', () => {
  /** The figures of each round, with the ronin where he was when they were drawn. */
  const weave = (x: number, z: number, seed: number) => {
    const { field, player } = call('summer', x, z, seed);
    const rounds: { figures: TelegraphState[]; x: number; z: number }[] = [];
    let known = 0;
    field.until(() => {
      Object.assign(player, { x, z, hp: player.maxHp });
      const fresh = field.state.telegraphs.filter((figure) => figure.id > known);
      if (fresh.length > 0) {
        known = Math.max(...fresh.map((figure) => figure.id));
        rounds.push({ figures: fresh.map((figure) => ({ ...figure })), x: player.x, z: player.z });
      }
      return field.state.enemies[0].attack !== 'art';
    }, 6);
    return rounds;
  };

  it('grows in rows side by side, one of them through him, and each time another way', () => {
    for (const [x, z, seed] of [[0, 2, 1], [6, -3, 2], [-9, 8, 3]]) {
      const rounds = weave(x, z, seed);
      expect(rounds).toHaveLength(3);
      for (const { figures, ...at } of rounds) {
        expect(figures.length).toBeGreaterThan(2);
        const [{ facing, width }] = figures;
        /** How far to the side of him each row runs. */
        const aside = figures.map((row) => (row.x - at.x) * Math.cos(facing) - (row.z - at.z) * Math.sin(facing)).sort((a, b) => a - b);
        expect(Math.min(...aside.map(Math.abs))).toBeLessThan(0.01);
        aside.slice(1).forEach((far, i) => expect(far - aside[i] - width).toBeGreaterThan(4 * PLAYER.radius));
        for (const row of figures) {
          expect(row.facing).toBe(facing);
          // From rim to rim.
          expect(Math.hypot(row.x, row.z)).toBeCloseTo(ARENA.radius, 5);
          expect(Math.hypot(row.x + Math.sin(facing) * row.radius, row.z + Math.cos(facing) * row.radius)).toBeCloseTo(ARENA.radius, 5);
        }
      }
      const between = (a: number, b: number) => Math.abs(Math.sin(rounds[a].figures[0].facing - rounds[b].figures[0].facing));
      // No two figures lie within half a right angle of each other.
      for (const [a, b] of [[0, 1], [1, 2], [0, 2]]) expect(between(a, b)).toBeGreaterThan(0.7);
    }
  });
});

describe('arts', () => {
  it('come back, but not at once', () => {
    const { field, warden } = call('winter');
    field.sim.debug.setInvulnerable(true);
    field.until(() => warden.attack !== 'art', 6);
    const from = field.state.time;
    field.until(() => warden.attack === 'art', 30);
    expect(field.state.time - from).toBeGreaterThan(8);
  });

  it('belong to the season he rose in', () => {
    const { field } = call('winter');
    field.sim.debug.setInvulnerable(true);
    field.sim.setBiome('spring');
    expect(only(field.run(2), 'artStrike').map((event) => event.season)).toEqual(['winter', 'winter']);
  });
});
