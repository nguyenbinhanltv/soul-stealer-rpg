import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { ENEMIES, GATE, TICK } from '../src/game/config';
import { CameraRig } from '../src/render/camera';
import type { PlayerAnchors } from '../src/render/contracts';
import { Field } from './field';

const HEAD = 3.4;

/** Lets the warden leap at the ronin from (dx, dz) away and returns how far its head gets from the centre, 1 being the edge. */
function leapFrom(dx: number, dz: number, aspect: number): number {
  const field = new Field({ biome: 'spring' });
  const { state } = field;
  field.sim.debug.setInvulnerable(true);
  Object.assign(state.player, { x: -dx / 2, z: -dz / 2, px: -dx / 2, pz: -dz / 2 });
  field.sim.debug.gotoWave(5);
  field.until(() => state.boss !== null);
  const boss = state.enemies.find((enemy) => enemy.id === state.boss?.enemyId)!;
  const camera = new PerspectiveCamera(30, aspect, 0.5, 140);
  const rig = new CameraRig(camera);
  const root = new Vector3();
  const head = new Vector3();
  let worst = 0;
  const frame = () => {
    root.set(state.player.x, 0, state.player.z);
    rig.update({ dt: TICK, simDt: TICK, time: 0, alpha: 1, foeAlpha: 1, foeDt: TICK }, state, { root } as PlayerAnchors);
  };
  field.until(() => boss.anim === 'idle' || boss.anim === 'move', 8);
  Object.assign(boss, { x: dx / 2, z: dz / 2, px: dx / 2, pz: dz / 2 });
  Object.assign(boss.mind!, { rest: 1.6, habit: { cleave: 0, leap: 1000, barrage: 0, encore: null, spiral: false }, summonRest: 1e6 });
  boss.speed = 0;
  let leapt = false;
  for (let i = 0; i < 60 * 6 && !(leapt && boss.anim === 'recover'); i++) {
    field.tap();
    frame();
    if (boss.attack !== 'leap' || boss.anim !== 'attack') continue;
    leapt = true;
    head.set(boss.x, boss.y + HEAD, boss.z).project(camera);
    worst = Math.max(worst, Math.abs(head.x), Math.abs(head.y));
  }
  expect(leapt).toBe(true);
  return worst;
}

describe('camera', () => {
  it.each([
    ['desktop', 16 / 9],
    ['wide phone', 2.16],
    ['upright phone', 0.46],
  ])('keeps the leaping warden in the picture on a %s', (_, aspect) => {
    const seen = [[0, -12], [9, -9], [12, 0], [9, 9], [0, 12], [-9, -9]].map(([dx, dz]) => leapFrom(dx, dz, aspect));
    for (const edge of seen) expect(edge).toBeLessThan(0.97);
  });

  it.each([
    ['desktop', 16 / 9],
    ['wide phone', 2.16],
    ['upright phone', 0.46],
  ])('shows all of a ghost gate, up to its ridge, to whoever fights it on a %s', (_, aspect) => {
    for (const angle of GATE.angles) {
      for (const away of [2.5, 5, 7]) {
        const field = new Field();
        const { state } = field;
        const from = GATE.distance - away;
        const gate = field.enemy('gate', Math.sin(angle) * GATE.distance, Math.cos(angle) * GATE.distance);
        Object.assign(state.player, { x: Math.sin(angle) * from, z: Math.cos(angle) * from });
        const camera = new PerspectiveCamera(30, aspect, 0.5, 140);
        const rig = new CameraRig(camera);
        const root = new Vector3(state.player.x, 0, state.player.z);
        for (let i = 0; i < 3; i++) rig.update({ dt: TICK, simDt: TICK, time: 0, alpha: 1, foeAlpha: 1, foeDt: TICK }, state, { root } as PlayerAnchors);
        const ridge = new Vector3(gate.x, ENEMIES.gate.height - 0.3, gate.z).project(camera);
        const feet = root.clone().project(camera);
        for (const point of [ridge, feet]) expect(Math.max(Math.abs(point.x), Math.abs(point.y)), `${angle.toFixed(1)} ${away}`).toBeLessThan(0.97);
      }
    }
  });

  describe('in his hand, for a picture', () => {
    /** A rig that has followed him for a moment, and a way to let time pass. */
    function hold() {
      const field = new Field({ biome: 'spring' });
      const camera = new PerspectiveCamera(30, 16 / 9, 0.5, 140);
      const rig = new CameraRig(camera);
      const frame = () => rig.update({ dt: TICK, simDt: 0, time: 0, alpha: 1, foeAlpha: 1, foeDt: 0 }, field.state, { root: new Vector3() } as PlayerAnchors);
      const wait = () => {
        for (let i = 0; i < 90; i++) frame();
      };
      wait();
      return { camera, rig, frame, wait };
    }

    it('starts from where it is, and goes back to him afterwards', () => {
      const { camera, rig, frame, wait } = hold();
      const before = camera.position.clone();
      rig.roam(true);
      frame();
      expect(camera.position.distanceTo(before)).toBeLessThan(0.02);
      rig.turn(1.2, 0.2);
      rig.drift(0.4, 0.1);
      wait();
      expect(camera.position.distanceTo(before)).toBeGreaterThan(3);
      rig.roam(false);
      frame();
      expect(camera.position.distanceTo(before)).toBeLessThan(0.02);
    });

    it('stays above the water and within the garden', () => {
      const { camera, rig, wait } = hold();
      rig.roam(true);
      for (const [yaw, pitch, factor] of [[0, -9, 0.01], [2, -9, 99], [4, 9, 99], [6, 0, 0.01]]) {
        rig.turn(yaw, pitch);
        rig.approach(factor);
        for (let i = 0; i < 200; i++) rig.drift(0.2, -0.2);
        wait();
        expect(camera.position.y).toBeGreaterThan(0.29);
        expect(Math.hypot(camera.position.x, camera.position.z)).toBeLessThan(37);
        expect(rig.reach).toBeGreaterThan(1.4);
      }
    });
  });

  it('goes a little way towards the last of a wave, and comes back to him', () => {
    const field = new Field();
    const { state } = field;
    const camera = new PerspectiveCamera(30, 16 / 9, 0.5, 140);
    const rig = new CameraRig(camera);
    const root = new Vector3(state.player.x, 0, state.player.z);
    const frame = () => {
      rig.update({ dt: TICK, simDt: TICK, time: 0, alpha: 1, foeAlpha: 1, foeDt: TICK }, state, { root } as PlayerAnchors);
      return camera.position.clone();
    };
    for (let i = 0; i < 120; i++) frame();
    const home = frame();
    // As far away as anybody can fall.
    rig.linger(13, 0);
    const way = Array.from({ length: 90 }, frame);
    const aside = way.map(({ x }) => x - home.x);
    expect(Math.max(...aside)).toBeGreaterThan(1);
    expect(Math.max(...aside)).toBeLessThan(1.8);
    // Nearer, and never in a jump.
    expect(Math.min(...way.map(({ y }) => y))).toBeLessThan(home.y - 0.8);
    way.forEach((at, i) => expect(at.distanceTo(way[i - 1] ?? home)).toBeLessThan(0.4));
    expect(way.at(-1)!.distanceTo(home)).toBeLessThan(0.02);
  });
});
