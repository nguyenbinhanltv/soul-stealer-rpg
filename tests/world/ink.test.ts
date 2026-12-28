import { expect, it } from 'vitest';
import * as T from 'three';
import { FieldShadows } from '../../src/render/worldQuality';
import { Spar } from '../../server/world/spar';
import { Interest } from '../../server/world/interest';
import { decodeFrame, encodeFrame } from '../../src/world/wire';
import { inkFor, shareFor } from '../../src/render/worldInk';
import { FAMILY_COLORS, HOSTILE_COLOR, setWarning, SLASH_COLOR } from '../../src/render/palette';
import type { Effect } from '../../src/world/protocol';

const swing: Effect = { type: 'swing', x: 0, z: 0, remote: true, family: 'slash' };

it('distinguishes identical strokes by side before sorting for the listener, even in the compressed frame', () => {
  for (const preview of [false, true]) {
    const ids = ['a','b','c','d'];
    const s = new Spar('pair', ids.map(id => ({
      id, name: id, blade: 'slash', calling: 'seal', auto: false, session: true,
    })), 0, {
      id: 'flag', at: 0, confirmed: true, names: ['A','B'], guilds: ['A','B'], squads: [['a','b'],['c','d']],
    }, preview);
    const [me, friend, rival] = ids.map(id => s.z.people.get(id)!);
    Object.assign(rival, {x: friend.x, z: friend.z});
    s.z.emit('swing', friend, 1, me);
    s.z.emit('swing', rival, 1, me);
    s.z.emit('pulse', friend, 0, undefined, 'pierce', rival.id);
    const f = new Interest().frame(s.z, me, 0);
    const packed = encodeFrame(f);
    if (typeof packed === 'string') throw Error('missing binary frame');
    for (const row of [f,decodeFrame(packed)]) {
      expect(row.events.map(e => !!e.hostile)).toEqual([false,true,false]);
      expect(row.events.every(e => e.remote)).toBe(true);
    }
    s.z.emit('pulse', {x: rival.x, z: rival.z}, 0, undefined, 'pierce', rival.id);
    expect(s.z.effectsFor(me).at(-1)?.hostile).toBe(true);
  }
});
it('keeps an enemy strike, our own hit and the ground ring in all three modes', () => {
  for (const mode of ['full','soft','off'] as const) {
    expect(shareFor({...swing, hostile:true}, mode)).toBe(1);
    expect(shareFor({...swing, remote:false}, mode)).toBe(1);
    expect(shareFor({...swing, type:'pulse', by:'seal'}, mode)).toBeGreaterThan(0);
    expect(shareFor({...swing, type:'cast', by:'seal'}, mode)).toBeGreaterThan(0);
  }
  expect(shareFor(swing,'off')).toBe(0);
  expect(shareFor(swing,'soft')).toBeLessThan(shareFor(swing,'full'));
  expect(shareFor(swing,undefined)).toBe(0.32);
});
it('follows live warning tint first, then the blade family', () => {
  try {
    setWarning('yellow');
    expect(inkFor({...swing, hostile:true})).toBe(HOSTILE_COLOR);
    expect(inkFor({...swing, hurt:true})).toBe(HOSTILE_COLOR);
    // A blow of one's own that lands on the rival stays cold, and one that lands on oneself does not.
    expect(inkFor({...swing, type:'hit', family:undefined, hurt:true, hostile:true})).toBe(SLASH_COLOR);
    expect(inkFor({...swing, type:'hit', family:undefined, hurt:true, remote:undefined})).toBe(HOSTILE_COLOR);
    expect(inkFor(swing)).toBe(FAMILY_COLORS.slash);
    expect(inkFor({...swing, family:'pierce'})).toBe(FAMILY_COLORS.pierce);
  } finally { setWarning('vermilion'); }
});

it('keeps the mounted scale and foot location while batching all visible shadows in one draw', () => {
  const scene = new T.Scene();
  const batch = new FieldShadows(scene);
  const material = new T.MeshBasicMaterial(), disk = new T.PlaneGeometry();
  const actors = Array.from({ length: 41 }, (_, i) => {
    const root = new T.Group(), shadow = new T.Mesh(disk, material);
    scene.add(root);
    root.add(shadow);
    root.position.set(i,0,-i);
    shadow.position.y = 0.07;
    shadow.scale.set(3,4,1);
    shadow.visible = i > 0;
    return { root, shadow };
  });
  batch.draw(actors,true);
  expect(actors.every(v => v.shadow.parent === null)).toBe(true);
  const all = scene.children.filter(m => m instanceof T.InstancedMesh);
  expect(all).toHaveLength(1);
  const mesh = all[0] as T.InstancedMesh;
  expect(mesh.count).toBe(40);
  const first = new T.Matrix4();
  mesh.getMatrixAt(0,first);
  expect(first.elements[12]).toBe(1);
  expect(first.elements[13]).toBeCloseTo(0.07);
  expect(first.elements[5]).toBe(4);
  batch.draw(actors,false);
  expect(actors.every(v => v.shadow.parent === v.root)).toBe(true);
  expect(mesh.visible).toBe(false);
  batch.dispose();
  expect(mesh.parent).toBeNull();
  material.dispose();
  disk.dispose();
});
