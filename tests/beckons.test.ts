import { PerspectiveCamera, Vector2, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FERRY, TICK, TOLL } from '../src/game/config';
import { beckonsOf, callsBell, CROWD, laneOf, placeOf, REST, type BeckonId } from '../src/render/beckons';
import { reachOf, Sight } from '../src/render/beyond';
import { CameraRig } from '../src/render/camera';
import type { PlayerAnchors } from '../src/render/contracts';
import { Field } from './field';

const everywhere = () => true;
const nowhere = () => false;
const ids = (field: Field, beyond: (x: number, y: number, z: number, id: BeckonId) => boolean = everywhere) => beckonsOf(field.state, beyond).map(({ id }) => id);

/** A crowd around him, and the bell with its voice back. */
function crowd(size = CROWD): Field {
  const field = new Field();
  for (let i = 0; i < size; i++) field.enemy('husk', i - 2, -3);
  field.state.toll.charge = 1;
  return field;
}

/** The boat of the dead on its way past him. */
function boat(): Field {
  const field = new Field();
  field.state.ferry = { id: 1, side: 1, waits: 0, way: 0, x: 0, z: -11, px: 0, pz: -11, facing: Math.PI / 2, pfacing: Math.PI / 2, lamps: FERRY.lamps.map(() => -1), strikes: -1, rest: 9, warning: null } as unknown as NonNullable<Field['state']['ferry']>;
  return field;
}

describe('the sign for the great bell', () => {
  it('stands while the bell has its voice and there is a crowd to hear it', () => {
    expect(ids(crowd())).toEqual(['bell']);
    expect(beckonsOf(crowd().state, everywhere)[0]).toMatchObject({ x: TOLL.x, z: TOLL.z });
    expect(ids(crowd(CROWD - 1))).toEqual([]);
    const spent = crowd();
    spent.state.toll.charge = 0.99;
    expect(ids(spent)).toEqual([]);
  });

  it('stays while some of them are left, once it stands', () => {
    const calls = (size: number) => beckonsOf(crowd(size).state, everywhere, true).length;
    expect(calls(REST)).toBe(1);
    expect(calls(REST - 1)).toBe(0);
  });

  it('is not there when he sees the bell, nor in a duel, nor when the run is over', () => {
    expect(ids(crowd(), nowhere)).toEqual([]);
    const duel = crowd();
    duel.state.duel = {} as NonNullable<typeof duel.state.duel>;
    expect(callsBell(duel.state)).toBe(false);
    const over = crowd();
    over.state.phase = 'dead';
    expect(ids(over)).toEqual([]);
  });
});

describe('the sign for the boat of the dead', () => {
  it('shows the way to the closest lantern that still hangs', () => {
    const field = boat();
    field.state.player.x = 6;
    const [first] = beckonsOf(field.state, everywhere);
    expect(first).toMatchObject({ id: 'boat', y: FERRY.height });
    const lamps = field.state.ferry!.lamps;
    lamps[0] = 0.5;
    const [second] = beckonsOf(field.state, everywhere);
    expect(second!.x).toBeLessThan(first!.x);
  });

  it('goes with the last lantern, and is not there before the boat is', () => {
    const field = boat();
    field.state.ferry!.waits = 2;
    expect(ids(field)).toEqual([]);
    field.state.ferry!.waits = 0;
    expect(ids(field)).toEqual(['boat']);
    field.state.ferry!.lamps.fill(1);
    expect(ids(field)).toEqual([]);
  });

  it('is not there as soon as one lantern is in the picture', () => {
    expect(ids(boat(), (x) => x < 2)).toEqual([]);
  });
});

describe('the place of a sign', () => {
  it.each([[1280, 720], [844, 390], [568, 320]])('is inside of a picture of %i by %i, on the side where the bell is', (width, height) => {
    const field = crowd();
    Object.assign(field.state.player, { x: -5, z: 1 });
    const camera = new PerspectiveCamera(30, width / height, 0.5, 140), rig = new CameraRig(camera), root = new Vector3(-5, 0, 1);
    for (let i = 0; i < 240; i++) rig.update({ dt: TICK, simDt: TICK, time: 0, alpha: 1, foeAlpha: 1, foeDt: TICK }, field.state, { root } as PlayerAnchors);
    const sight = new Sight();
    sight.look(camera, root, new Vector2(width, height), []);
    const [bell] = beckonsOf(field.state, (x, y, z) => sight.isBeyond(x, y, z));
    expect(bell?.id).toBe('bell');
    const home = sight.whereHeIs({ x: 0, y: 0 }), angle = sight.wayTo(bell!.x, bell!.y, bell!.z), room = 20;
    const at = placeOf(home, angle, reachOf(home, Math.sin(angle), -Math.cos(angle), width, height, room, []));
    expect(at.x).toBeGreaterThan(width * 0.75);
    expect(at.x).toBeLessThanOrEqual(width - room + 0.01);
    expect(at.y).toBeGreaterThanOrEqual(room - 0.01);
    expect(at.y).toBeLessThanOrEqual(height - room + 0.01);
  });

  it('is a lane further in where an arrow points that way, and never on top of it', () => {
    const size = 20, reach = 300;
    expect(laneOf(0.5, reach, size, [])).toBe(reach);
    expect(laneOf(0.5, reach, size, [2, -1])).toBe(reach);
    for (const arrow of [0.5, 0.45, 0.55]) expect(reach - laneOf(0.5, reach, size, [arrow])).toBeGreaterThan(size * 2);
    // Either side of straight down.
    expect(laneOf(Math.PI - 0.02, reach, size, [-Math.PI + 0.02])).toBeLessThan(reach);
  });
});
