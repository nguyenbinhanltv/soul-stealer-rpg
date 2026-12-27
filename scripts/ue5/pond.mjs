// Editor input in source metres. No production imports of this module.
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Quaternion, Vector3 } from 'three';
import { ASSET_DIR, MANIFEST, ROOT, io } from '../assets/lib.mjs';
import { ARENA, ENEMIES, LANTERNS, PLAYER, TOLL } from '../../src/game/config';
import { cueFor } from '../../src/audio/cues';
import { BELL_YAW } from '../../src/render/world/greatBell';

const revision = '09d97f40b903b91ea73883817802f3e9f656b5d9';
const origin = () => [0, 0, 0];
// JSON serializes -0 as 0. Canonicalize signed zero without rounding any pose.
const canonical = v => v.map(n => n === 0 ? 0 : n);
const trs = (p = origin(), q = [0, 0, 0, 1], s = [1, 1, 1]) => ({ p: canonical(p), q: canonical(q), s: canonical(s) });
const disc = (role, radius) => ({ role, shape: 'disc', a: origin(), b: origin(), radius });
const entity = (id, asset, node, fields = {}) => ({
  id, asset, node, parent: null, socket: null, local: trs(), sockets: [], events: [], colliders: [], ...fields,
});

function catalog(names, prefix) {
  assert(names.every(Boolean) && new Set(names).size === names.length, prefix + ': empty or duplicate name');
  return Object.fromEntries(names.map(name => [name, prefix + '.' + name]));
}

// Source files are selected here, never by a path taken from a proposed manifest.
export async function pondSources() {
  const sources = new Map();
  const catalogue = JSON.parse(readFileSync(MANIFEST, 'utf8')).assets;
  const reference = readFileSync(join(ROOT, 'docs/ue5/assets-09d97f4.csv'), 'utf8').trim().split(/\r?\n/).slice(1);
  const hashes = new Map(reference.map(row => [row.split(',')[1], row.split(',').at(-1)]));
  for (const id of ['ronin', 'husk', 'diorama', 'props', 'bell']) {
    const file = id + '.glb';
    const bytes = readFileSync(join(ASSET_DIR, file));
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    assert.equal(sha256, hashes.get(file), id + ': differs from 09d97f4');
    assert.equal(sha256, catalogue[id].sha256, id + ': differs from web manifest');
    const root = (await io.readBinary(new Uint8Array(bytes))).getRoot();
    const bones = new Set(root.listSkins().flatMap(s => s.listJoints().map(n => n.getName())));
    const nodes = new Map(root.listNodes().map(n => [n.getName(), n]));
    assert.equal(nodes.size, root.listNodes().length, id + ': duplicate nodes');
    const durations = new Map(root.listAnimations().map(a =>
      [a.getName(), Math.max(...a.listSamplers().map(s => s.getInput().getArray().at(-1)))]));
    const clips = catalog(root.listAnimations().map(a => a.getName()), id);
    const materials = catalog(root.listMaterials().map(m => m.getName()), id);
    sources.set(id, { asset: { id, file, sha256, materials, clips }, nodes, bones, durations });
  }
  return sources;
}

function local(node) {
  return trs(node.getTranslation().slice(), new Quaternion().fromArray(node.getRotation()).normalize().toArray(), node.getScale().slice());
}

export function pond(sources) {
  const entities = [], audio = {}, vfx = {};
  const ronin = sources.get('ronin');
  // Animated helper bones already carry their local TRS. No second socket offset.
  const sockets = [...ronin.bones].filter(b => b.startsWith('socket_')).map(bone => ({ id: bone, bone, local: trs() }));
  const hero = entity('player', 'ronin', 'ronin_body', { sockets, colliders: [disc('body', PLAYER.radius)] });
  for (const [i, clip] of ['slash_1', 'slash_2', 'slash_3', 'thrust', 'rise', 'whirl', 'draw'].entries()) {
    const drawn = clip === 'draw';
    const event = { type: 'slash', combo: drawn ? 0 : Math.min(i, 2), form: i < 3 || drawn ? 'fall' : clip, drawn, x: 0 };
    const sound = cueFor(event).sound;
    audio[sound] = 'sound.' + sound;
    vfx[clip] = 'swing.' + clip;
    hero.events.push({ clip, tick: 0, event: 'slash', audio: sound, vfx: clip });
  }
  entities.push(hero);
  for (const name of ['ronin_katana', 'ronin_sheath', 'ronin_hat', 'ronin_scarf_L', 'ronin_scarf_R']) {
    const node = ronin.nodes.get(name);
    entities.push(entity(name, 'ronin', name, { parent: hero.id, socket: node.getParentNode().getName(), local: local(node) }));
  }
  entities.push(entity('husk', 'husk', 'husk_body', {
    colliders: [disc('body', ENEMIES.husk.radius), disc('hurt', ENEMIES.husk.radius)],
  }));
  for (const [name, node] of sources.get('diorama').nodes) {
    if (node.getMesh()) {
      const colliders = name === 'water' ? [disc('boundary', ARENA.radius)] : [];
      entities.push(entity(name, 'diorama', name, { local: local(node), colliders }));
    }
    if (!name.startsWith('anchor_lantern_')) continue;
    const index = Number(name.slice(-2)) - 1;
    const obstacle = LANTERNS[index];
    const transform = local(node);
    if (obstacle) {
      const [x, , z] = transform.p;
      assert(Math.hypot(x - obstacle.x, z - obstacle.z) < 0.001, name + ': anchor differs by over 1 mm');
    }
    const colliders = obstacle ? [disc('obstacle', obstacle.radius)] : [];
    entities.push(entity(name, 'props', 'lantern_stone', { local: transform, colliders }));
    entities.push(entity(name + '.light', 'props', 'lantern_light', { parent: name }));
  }
  const rack = trs([TOLL.x, 0, TOLL.z], new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), BELL_YAW).toArray());
  entities.push(entity('bell', 'bell', 'bell_rack', { local: rack, colliders: [disc('obstacle', TOLL.radius)] }));
  for (const name of ['bell_body', 'bell_light']) {
    entities.push(entity(name, 'bell', name, { parent: 'bell', local: local(sources.get('bell').nodes.get(name)) }));
  }
  const assets = Array.from(sources.values(), s => structuredClone(s.asset));
  return { version: 1, revision, assets, entities, audio, vfx };
}

function index(rows, kind) {
  const map = new Map();
  for (const row of rows) {
    assert(typeof row.id === 'string' && row.id, kind + ': empty ID');
    assert(!map.has(row.id), row.id + ': duplicate ' + kind);
    map.set(row.id, row);
  }
  return map;
}

function checkTransform(id, { p, q, s }) {
  for (const [v, length] of [[p, 3], [q, 4], [s, 3]]) {
    assert(Array.isArray(v) && v.length === length && v.every(Number.isFinite), id + ': invalid component');
  }
  assert(Math.abs(Math.hypot(...q) - 1) <= 1e-6, id + ': invalid rotation');
  assert(s.every(n => n > 0), id + ': invalid scale');
}

// Reject substitutions even if they would be valid for a different import recipe.
export function validatePond(manifest, sources) {
  assert.equal(manifest.version, 1);
  assert.equal(manifest.revision, revision);
  const assets = index(manifest.assets, 'asset'), entities = index(manifest.entities, 'entity');
  for (const [id, asset] of assets) {
    const expected = sources.get(id)?.asset;
    assert(expected && asset.file === expected.file, id + ': unexpected file');
    assert.equal(asset.sha256, expected.sha256, id + ': source hash mismatch');
    assert.deepEqual(asset, expected, id + ': incorrect source slots');
  }
  assert.equal(assets.size, sources.size, 'missing source asset');
  for (const [id, row] of entities) {
    const source = sources.get(row.asset);
    assert(source?.nodes.has(row.node), id + ': missing node ' + row.node);
    checkTransform(id, row.local);
    const parents = new Set([id]);
    for (let p = row.parent; p !== null; p = entities.get(p).parent) {
      assert(entities.has(p), id + ': missing parent ' + p);
      assert(!parents.has(p), id + ': parent cycle');
      parents.add(p);
    }
    if (row.socket !== null) {
      assert(entities.get(row.parent)?.sockets.some(s => s.id === row.socket), id + ': missing socket ' + row.socket);
    }
    for (const socket of index(row.sockets, 'socket').values()) {
      assert(source.bones.has(socket.bone), id + ': missing bone ' + socket.bone);
      checkTransform(id + '/' + socket.id, socket.local);
    }
    for (const e of row.events) {
      const seconds = source.durations.get(e.clip);
      assert(seconds > 0 && Number.isInteger(e.tick) && e.tick >= 0 && e.tick < Math.ceil(seconds * 60 - 1e-4),
        id + ': event outside clip ' + e.clip);
      for (const key of ['audio', 'vfx']) {
        assert(e[key] === null || Object.hasOwn(manifest[key], e[key]), id + ': missing ' + key + ' ' + e[key]);
      }
    }
    for (const c of row.colliders) {
      assert(c.shape === 'disc' && c.radius > 0 && Number.isFinite(c.radius), id + ': invalid collider');
      assert.deepEqual(c.a, c.b, id + ': invalid disc endpoints');
    }
  }
  const expected = pond(sources);
  for (const e of expected.entities) assert.deepEqual(entities.get(e.id), e, e.id + ': unexpected scene change');
  assert.deepEqual(manifest, expected, 'unexpected manifest data or ordering');
}
