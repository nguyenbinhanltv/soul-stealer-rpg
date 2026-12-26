import { strict as assert } from 'node:assert';
import { mkdirSync, writeFileSync } from 'node:fs';
import { beforeAll, it } from 'vitest';
import { pond, pondSources, validatePond } from '../scripts/ue5/pond.mjs';

let sources;

beforeAll(async () => {
  sources = await pondSources();
});

it('distinguishes all twelve lantern meshes from the eight gameplay obstacles and the bell', async () => {
  const manifest = pond(sources);
  validatePond(manifest, sources);
  validatePond(JSON.parse(JSON.stringify(manifest)), sources);
  assert.deepEqual(manifest, pond(await pondSources()), 'repeated extraction changed the scene');
  const rows = manifest.entities;
  const lights = rows.filter(r => r.node === 'lantern_stone');
  assert.equal(lights.length, 12);
  assert.equal(lights.filter(r => r.colliders.length).length, 8);
  assert.equal(rows.filter(r => r.colliders.some(c => c.role === 'obstacle')).length, 9);
  assert.deepEqual(rows.find(r => r.id === 'bell').local.p, [8.4, 0, -0.3]);
  assert.equal(rows.find(r => r.id === 'water').colliders[0].radius, 15);
  assert.equal(rows.find(r => r.id === 'ronin_katana').socket, 'socket_hand_R');
  assert.equal(rows.find(r => r.id === 'ronin_sheath').socket, 'socket_sheath');
  if (process.env.HK_UE5_CAPTURE === '1') {
    mkdirSync('artifacts/ue5/u03', { recursive: true });
    writeFileSync('artifacts/ue5/u03/pond.json', JSON.stringify(manifest, null, 2) + '\n');
  }
});

it.each([
  ['missing socket', (m, p) => { p.sockets = p.sockets.filter(s => s.id !== 'socket_hand_R'); }, /ronin_katana: missing socket socket_hand_R/],
  ['wrong hash', m => { m.assets[0].sha256 = '0'.repeat(64); }, /ronin: source hash/],
  ['duplicate ID', (m, p) => m.entities.push(p), /player: duplicate/],
  ['parent cycle', (_, p) => { p.parent = 'ronin_katana'; }, /player: parent cycle/],
  ['late event', (_, p) => { p.events[0].tick = 24; }, /player: event outside clip slash_1/],
  ['lost SFX', m => { delete m.audio.slash; }, /player: missing audio slash/],
  ['escaped path', m => { m.assets[0].file = '../ronin.glb'; }, /ronin: unexpected file/],
  ['bad scale', (_, p) => { p.local.s[1] = 0; }, /player: invalid scale/],
  ['bad bone', (_, p) => { p.sockets[0].bone = 'changed'; }, /player: missing bone changed/],
  ['silently dropped prop', m => { m.entities.pop(); }, /bell_light: unexpected scene change/],
])('rejects %s with a precise ID', (_, change, reason) => {
  const manifest = pond(sources);
  change(manifest, manifest.entities.find(r => r.id === 'player'));
  assert.throws(() => validatePond(manifest, sources), reason);
});
