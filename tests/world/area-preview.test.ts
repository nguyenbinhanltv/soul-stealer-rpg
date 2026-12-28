import { expect, it } from 'vitest';
import { WorldGame } from '../../server/world/game';
import { localRegion, type OpenRegion } from '../../server/world/host';
import { Region, type Boot, type RegionEvent } from '../../server/world/region';
import { initial, type WorldStore } from '../../server/world/store';
import { freshHero, type Area } from '../../src/world/build';
import { features, unlock } from '../../src/world/journey';
import { places } from '../../src/world/shore';
import { decodeFrame } from '../../src/world/wire';

it.each([
  [undefined, []],
  ['', []],
  ['all', []],
  ['shore,lkae', []],
  ['shore,', []],
  ['shore', ['shore']],
  ['lake', ['lake']],
  ['shore, lake', ['shore', 'lake']],
] as const)('only opts in explicitly named regions at boot (%s)', async (list, expected) => {
  const boots = new Map<Area, Boot>();
  const start: OpenRegion = async (boot, emit, lost) => {
    boots.set(boot.area, boot);
    return localRegion(boot, emit, lost);
  };
  const store = { restore: async () => null, restoreGate: async () => null };
  const game = new WorldGame(store as unknown as WorldStore, (e) => { throw e; }, 4, start, list);
  await game.open();
  expect(boots.size).toBe(2);
  for (const [area, boot] of boots) {
    if (expected.some((name) => name === area)) expect(boot.areaPreview).toBe(true);
    else expect(boot).not.toHaveProperty('areaPreview');
  }
});

function play(boot: Boot) {
  const events: RegionEvent[] = [];
  const region = new Region(boot, (event) => events.push(event));
  const seats = ['first', 'second'].map((id, i) => {
    const hero = freshHero(id);
    if (i) {
      unlock(hero, [...features], 0);
      hero.quests.push('warden', 'lake', 'kiln');
    }
    return { id, hero, receipt: '', epoch: id, connected: true, place: { ...initial(), area: boot.area } };
  });
  region.handle({ op: 'join', seats });
  const frames = () => {
    events.length = 0;
    for (let i = 0; i < 4; i++) region.step();
    const packet = events.find((e) => e.op === 'frames');
    if (packet?.op !== 'frames') throw Error('No region frame');
    return packet.updates.map(({ payload }) => {
      if (!(payload instanceof Uint8Array)) throw Error('Expected a binary frame');
      return decodeFrame(payload);
    });
  };
  return { region, frames };
}

const shore: Boot = { area: 'shore', limit: 4, saved: null };
it('sends the same flag on full and delta frames regardless of character features, without saving it', () => {
  const active = play({ ...shore, areaPreview: true });
  for (const full of [true, false])
    expect(active.frames()).toMatchObject([{ areaPreview: true, full }, { areaPreview: true, full }]);
  const saved = { state: active.region.zone.snapshot(), t: active.region.zone.t };
  expect(saved.state).not.toHaveProperty('areaPreview');
  const off = play({ ...shore, saved });
  expect(off.region.zone.t).toBe(saved.t);
  for (const frame of off.frames()) expect(frame).not.toHaveProperty('areaPreview');
  const resumed = play({ ...shore, saved, areaPreview: true });
  expect(resumed.frames().every((f) => f.areaPreview)).toBe(true);
  for (const frame of play({ ...shore, area: 'lake' }).frames()) expect(frame).not.toHaveProperty('areaPreview');
});

it.each([false, true])('inherits the owning region in a room and at the training dummy (%s)', (enabled) => {
  const boot: Boot = enabled ? { ...shore, areaPreview: true } : shore;
  const { region } = play(boot);
  region.rooms.action('second', 'run:kiln:0:solo:lead:vi', []);
  const room = region.rooms.zone('second');
  expect(room).not.toBe(region.zone);
  expect(room.areaPreview).toBe(enabled);
  const other = play(boot).region;
  Object.assign(other.zone.people.get('second')!, places.dummy);
  other.dojo.start('second', '0');
  expect(other.dojo.active('second')!.z.areaPreview).toBe(enabled);
});
