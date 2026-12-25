/** A crowd takes turns: shots come one after the other, and some go round him while others keep him busy. */
import { describe, expect, it } from 'vitest';
import { TICK } from '../src/game/config';
import { turnBetween } from '../src/game/math';
import type { Enemy } from '../src/game/world';
import { Field, only } from './field';

const APART = 0.35;

/** Lets time pass and calls `look` after every tick. */
function watch(field: Field, seconds: number, look: (tick: number) => void): void {
  for (let tick = 0; tick < seconds / TICK; tick++) {
    field.tap();
    look(tick);
  }
}

const inTheMaking = (field: Field) => field.state.enemies.filter(({ anim, attack }) => anim === 'windup' && (attack === 'bolt' || attack === 'rush')).length;

/** He stands in the middle and nothing can harm him. */
function besieged(wave = 1): Field {
  const field = new Field({ seed: 7 });
  field.state.wave.number = wave;
  field.sim.debug.setInvulnerable(true);
  if (field.state.player.autoSlash) field.tap({ toggleAuto: true });
  return field;
}

describe('shots', () => {
  it.each([1, 12])('come one after the other, however many shoot (wave %i)', (wave) => {
    const field = besieged(wave);
    const shooters = Array.from({ length: 8 }, (_, i) => field.enemy(i % 4 === 3 ? 'kasa' : 'wisp', 6 * Math.sin((i * Math.PI) / 4), 6 * Math.cos((i * Math.PI) / 4)));
    for (const each of shooters) Object.assign(each, { hp: 1e6, maxHp: 1e6 });
    const released: number[] = [];
    let most = 0;
    for (let tick = 0; tick < 40 / TICK; tick++) {
      const shots = only(field.tap(), 'enemyAttack').filter(({ attack }) => attack === 'bolt' || attack === 'rush');
      for (let i = 0; i < shots.length; i++) released.push(tick * TICK);
      most = Math.max(most, inTheMaking(field));
    }
    const gaps = released.slice(1).map((at, i) => at - released[i]);
    expect(most).toBe(2);
    expect(released.length).toBeGreaterThan(40);
    expect(Math.min(...gaps)).toBeGreaterThan(APART - TICK * 1.5);
  });

  it('are nobody’s privilege: each of them gets a turn', () => {
    const field = besieged();
    const wisps = Array.from({ length: 6 }, (_, i) => field.enemy('wisp', 6 * Math.sin(i), 6 * Math.cos(i)));
    const shot = new Set<number>();
    for (let i = 0; i < 8 / TICK; i++) for (const { enemyId } of only(field.tap(), 'enemyAttack')) shot.add(enemyId);
    expect(wisps.every(({ id }) => shot.has(id))).toBe(true);
  });

  it('do not wait for a claw, nor a claw for them', () => {
    const field = besieged();
    for (const x of [-1.6, 0, 1.6]) field.enemy('husk', x, 1.6);
    for (const x of [-5, 5]) field.enemy('wisp', x, 4);
    let together = false;
    watch(field, 6, () => {
      const making = field.state.enemies.filter(({ anim }) => anim === 'windup');
      together ||= making.some(({ attack }) => attack === 'claw') && making.some(({ attack }) => attack === 'bolt');
    });
    expect(together).toBe(true);
  });
});

describe('round to his back', () => {
  const offBack = ({ state: { player } }: Field, { x, z }: Enemy) => Math.abs(turnBetween(player.facing + Math.PI, Math.atan2(x - player.x, z - player.z)));
  /** He looks along +z and keeps doing so. */
  const steady = (field: Field) => void Object.assign(field.state.player, { facing: 0, slashFacing: 0 });

  /** Rows of husks before him who never tire of waiting for their claws. */
  function crowd(count: number): { field: Field; husks: Enemy[] } {
    const field = besieged();
    steady(field);
    const husks = Array.from({ length: count }, (_, i) => field.enemy('husk', (i - (count - 1) / 2) * 1.1, 3.4));
    for (const each of husks) each.cooldown = 0.8;
    return { field, husks };
  }

  it('two of a crowd go, and the others stay before him', () => {
    const { field, husks } = crowd(6);
    let most = 0;
    watch(field, 2.2, () => {
      steady(field);
      most = Math.max(most, husks.filter((each) => offBack(field, each) < 1).length);
    });
    expect(most).toBe(2);
    expect(husks.filter((each) => offBack(field, each) > Math.PI / 2).length).toBeGreaterThanOrEqual(3);
  });

  it('and strike from there', () => {
    const { field, husks } = crowd(6);
    let struck = false;
    watch(field, 5, () => {
      steady(field);
      struck ||= husks.some((each) => each.anim === 'windup' && offBack(field, each) < 1);
    });
    expect(struck).toBe(true);
  });

  it('one alone comes straight at him', () => {
    const { field, husks } = crowd(1);
    watch(field, 1.5, () => {
      steady(field);
      expect(offBack(field, husks[0])).toBeGreaterThan(2.2);
    });
  });

  it('nobody waits for ever for him to look the other way', () => {
    const { field, husks } = crowd(3);
    const struck = new Set<number>();
    // He turns with whoever goes round him.
    for (let i = 0; i < 6 / TICK; i++) {
      const [first] = husks;
      Object.assign(field.state.player, { facing: Math.atan2(first.x - field.state.player.x, first.z - field.state.player.z) });
      for (const { enemyId } of only(field.tap(), 'enemyAttack')) struck.add(enemyId);
    }
    expect(struck.size).toBe(3);
  });
});
