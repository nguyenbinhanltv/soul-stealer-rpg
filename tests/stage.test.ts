import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { TICK } from '../src/game/config';
import { placeIn } from '../src/game/places';
import type { BladeArchetype, BladePhase, BladeState, FormationId } from '../src/game/types';
import { Stage, type Body } from '../src/render/stage';

const DEGREE = Math.PI / 180;
const FAMILIES: readonly BladeArchetype[] = ['slash', 'pierce', 'crush'];
const HEADINGS = [0, 45, 90, 135, 180, 225, 270, 315];

/** The camera of the game over a ronin in the middle of the pond. */
function eye(): PerspectiveCamera {
  const camera = new PerspectiveCamera(30, 16 / 9, 0.5, 140);
  camera.position.set(0, 0.9 + 18.5 * Math.sin(0.82), 18.5 * Math.cos(0.82));
  camera.lookAt(0, 0.9, 0);
  camera.updateMatrixWorld();
  return camera;
}

/** Six blades that are where the simulation wants them. */
function fan(formation: FormationId, facing: number, phase: BladePhase = 'orbit'): BladeState[] {
  return Array.from({ length: 6 }, (_, slot) => {
    const { dx, dy, dz, x, y, z } = placeIn(formation, { x: 0, z: 0, yaw: facing, fold: 0, turn: 0.4 }, slot, 6, 0, { x: 0, y: 0, z: 0, dx: 0, dy: 1, dz: 0 });
    return { id: slot + 1, slot, archetype: FAMILIES[slot % 3], tier: 3, phase, phaseTime: 0, x, y, z, px: x, py: y, pz: z, dx, dy, dz, pdx: dx, pdy: dy, pdz: dz, roll: 0, proll: 0, evolveLeft: 0 } as BladeState;
  });
}

/** Lets some time pass while he looks one way. */
function settle(stage: Stage, formation: FormationId, facing: number, seconds = 2, clear: readonly Body[] = []): BladeState[] {
  const blades = fan(formation, facing);
  for (let t = 0; t < seconds; t += TICK) stage.update(TICK, 1, { x: 0, z: 0, facing }, formation, blades, eye(), clear);
  return blades;
}

const places = (stage: Stage, blades: readonly BladeState[]) =>
  blades.map((blade) => {
    const { at, direction, size, thin } = stage.show(blade, 1);
    return { at: at.clone(), direction: direction.clone(), size, thin };
  });

describe('Where blades are shown', () => {
  it('leaves a blade that is on its way exactly where it is', () => {
    for (const phase of ['flight', 'hold', 'recall', 'wheel', 'ride', 'dart'] as const) {
      const stage = new Stage();
      const blades = fan('peacock', 1, phase);
      for (let i = 0; i < 60; i++) stage.update(TICK, 1, { x: 0, z: 0, facing: 1 }, 'peacock', blades, eye(), []);
      for (const [i, { at, direction, size }] of places(stage, blades).entries()) {
        const { dx, dy, dz, x, y, z } = blades[i];
        expect(at.distanceTo(new Vector3(x, y, z))).toBeLessThan(1e-9);
        expect(direction.distanceTo(new Vector3(dx, dy, dz))).toBeLessThan(1e-6);
        expect(size).toBe(1);
      }
    }
  });

  it('has let go of a blade before it has done taking aim', () => {
    const stage = new Stage();
    settle(stage, 'peacock', 1);
    const aiming = fan('peacock', 1, 'aim');
    for (let t = 0; t < 0.22; t += TICK) stage.update(TICK, 1, { x: 0, z: 0, facing: 1 }, 'peacock', aiming, eye(), []);
    for (const [i, { at, size }] of places(stage, aiming).entries()) {
      expect(at.distanceTo(new Vector3(aiming[i].x, aiming[i].y, aiming[i].z))).toBeLessThan(1e-9);
      expect(size).toBe(1);
    }
  });

  it('never leaves the peacock edge-on to the camera, whichever way he looks', () => {
    for (const heading of HEADINGS) {
      const stage = new Stage();
      settle(stage, 'peacock', heading * DEGREE);
      expect(Math.abs(Math.cos(stage.yaw)), `heading ${heading}`).toBeGreaterThan(Math.cos(41 * DEGREE));
    }
  });

  it('keeps his left on his left', () => {
    for (const heading of HEADINGS) {
      const stage = new Stage();
      const shown = places(stage, settle(stage, 'peacock', heading * DEGREE));
      const left = new Vector3(Math.cos(heading * DEGREE), 0, -Math.sin(heading * DEGREE));
      expect(shown[0].at.dot(left), `heading ${heading}`).toBeGreaterThan(shown[5].at.dot(left));
      // And all of them behind him rather than in his face.
      const ahead = new Vector3(Math.sin(heading * DEGREE), 0, Math.cos(heading * DEGREE));
      expect(shown.reduce((sum, { at }) => sum + at.dot(ahead), 0) / 6).toBeLessThan(-0.15);
    }
  });

  it('hides hardly any of the blades behind others', () => {
    const camera = eye();
    const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    const spot = new Vector3();
    for (const formation of ['peacock', 'bell', 'geese'] as const) {
      for (const heading of HEADINGS) {
        const stage = new Stage();
        const seen = new Set<string>();
        let drawn = 0;
        for (const { at, direction, size } of places(stage, settle(stage, formation, heading * DEGREE))) {
          // A bar as wide as a broad blade, turned to the camera, in squares of two centimetres.
          const mine = new Set<string>();
          const flatX = direction.dot(right);
          const flatY = direction.dot(up);
          const flat = Math.hypot(flatX, flatY) || 1;
          for (let t = 0.15; t < 1.4 * size; t += 0.01) {
            spot.copy(at).addScaledVector(direction, t);
            for (let w = -0.14 * size; w <= 0.14 * size; w += 0.01) mine.add(`${Math.round((spot.dot(right) - (flatY / flat) * w) * 50)},${Math.round((spot.dot(up) + (flatX / flat) * w) * 50)}`);
          }
          drawn += mine.size;
          for (const square of mine) seen.add(square);
        }
        expect(1 - seen.size / drawn, `${formation}, heading ${heading}`).toBeLessThan(0.1);
      }
    }
  });

  it('swings the fan round when he turns on the spot, and never lets it jump', () => {
    const stage = new Stage();
    settle(stage, 'peacock', 0);
    let before = places(stage, fan('peacock', 0));
    for (let i = 1; i <= 240; i++) {
      const facing = (i / 240) * Math.PI * 2;
      const blades = fan('peacock', facing);
      stage.update(TICK, 1, { x: 0, z: 0, facing }, 'peacock', blades, eye(), []);
      const now = places(stage, blades);
      for (const [k, { at }] of now.entries()) expect(at.distanceTo(before[k].at)).toBeLessThan(0.3);
      before = now;
    }
  });

  it('lets one see through a blade that hides somebody who is about to strike', () => {
    const stage = new Stage();
    // Behind him, seen from the camera, where the middle of the fan stands on the picture.
    const behind = { x: 0, y: 0, z: -2.4, height: 1.6, radius: 0.45 };
    const shown = places(stage, settle(stage, 'peacock', 0, 2, [behind]));
    expect(Math.max(...shown.map(({ thin }) => thin))).toBeGreaterThan(0.6);
    expect(shown[0].thin).toBe(0);
    expect(stage.thinned).toBeGreaterThan(0.6);
    // In front of the fan nobody is hidden.
    const clear = places(stage, settle(stage, 'peacock', 0, 3, [{ ...behind, z: 3 }]));
    expect(Math.max(...clear.map(({ thin }) => thin))).toBe(0);
  });

  it('lets one see through a blade that takes aim over somebody, and never through one on its way', () => {
    const behind = { x: 0, y: 0, z: -2.4, height: 1.6, radius: 0.45 };
    const most = (phase: BladePhase, seconds: number, stage = new Stage()) => {
      const blades = fan('peacock', 0, phase);
      for (let t = 0; t < seconds; t += TICK) stage.update(TICK, 1, { x: 0, z: 0, facing: 0 }, 'peacock', blades, eye(), [behind]);
      return Math.max(...places(stage, blades).map(({ thin }) => thin));
    };
    const stage = new Stage();
    expect(most('aim', 0.6, stage)).toBeGreaterThan(0.6);
    expect(most('flight', 0.2, stage)).toBeLessThan(0.05);
    expect(most('flight', 1)).toBe(0);
  });
});
