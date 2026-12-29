import { expect, it } from 'vitest';
import { BoxGeometry, Frustum, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, OrthographicCamera } from 'three';
import { Copies } from '../../src/render/shore/copies';
import { memberState, nextAtDock, aimedFrom, within } from '../../src/world/hub';
import { origin } from '../../src/world/shore';
import { freshHero } from '../../src/world/build';
import type { Member } from '../../src/world/protocol';
import { Zone } from '../../src/world/zone';
import { Interest } from '../../server/world/interest';
import { fighter } from './arena';

const member: Member = { id:'b', name:'Bạch Liên', area:'shore', ...origin, hp:34, max:120, goal:'shrine' };
it('uses the party feed when an actor is far, across the lake, disconnected or fallen', () => {
  expect(memberState(member,'shore',origin)).toMatchObject({ sign:'!', detail:'29%', danger:true });
  expect(memberState({...member,hp:36},'shore',origin).danger).toBe(false);
  expect(memberState({...member,hp:0},'shore',origin).detail).toBe('Gục');
  expect(memberState({...member,x:78},'shore',origin)).toMatchObject({sign:'!',detail:'Xa · 29%'});
  expect(memberState({...member,area:'lake'},'shore',origin).detail).toContain('Hồ');
  expect(memberState({...member,online:false,hp:0},'shore',origin)).toMatchObject({detail:'Mất mạng', danger:false});
  // Whoever is in the arena still has their place in the region written down, but is not there.
  expect(memberState({...member,arena:true},'shore',origin)).toMatchObject({sign:'',detail:'Võ Đài',danger:false});
  expect([within(member,'shore'), within(member,'lake'), within({...member,arena:true},'shore')]).toEqual([true,false,false]);
});
it('offers one way to the actual next stop without assuming that route assistance is enabled', () => {
  const z = new Zone('shore','a',true);
  const p = z.join('a',freshHero('An'),origin);
  const frame = new Interest().frame(z,p,0);
  expect(nextAtDock(p.hero,frame,p,'shrine',false)).toEqual('map');
  expect(nextAtDock(fighter('seal'),frame,p,'shrine',false)).toBe('walk:shrine');
  for (const f of [{...frame,combat:true},{...frame,areaPreview:undefined},{...frame,walking:'forge'}])
    expect(nextAtDock(p.hero,f,p,'shrine',false)).toBeUndefined();
  expect(nextAtDock(p.hero,frame,p,'shrine',true)).toBeUndefined();
  expect(nextAtDock(p.hero,frame,{...p,x:7},'shrine',false)).toBeUndefined();
});
it('keeps direction legible as text even in a full screen menu', () => {
  const names = ['Phải','Dưới phải','Dưới','Dưới trái','Trái','Trên trái','Trên','Trên phải'];
  [[8,0],[4,4],[0,9],[-2,2],[-7,0],[-3,-3],[0,-7],[2,-2]].forEach(([x,y], turn) => {
    expect(aimedFrom(x,y)).toEqual({name:names[turn],turn});
  });
  expect(aimedFrom(0,0)).toEqual({name:'Tại chỗ',turn:null});
});

it('batches distant rocks but still lets individual cover fade when a player passes behind it', () => {
  const tile = new Group(), stone = new MeshStandardMaterial();
  const geometry = new BoxGeometry();
  const pieces = [1,2,3].map(x => {
    const piece = new Mesh(geometry,stone);
    piece.position.set(x,1,0);
    tile.add(piece);
    return piece;
  });
  const parent = new Group();
  parent.position.set(10, 0, -5);
  tile.scale.setScalar(1.5);
  parent.add(tile);
  const scene = new Group();
  scene.add(parent);
  const batch = new Copies(scene, material => material), eye = new OrthographicCamera(-50, 50, 50, -50, -50, 50);
  const view = new Frustum().setFromProjectionMatrix(eye.projectionMatrix);
  const update = (enabled: boolean) => {
    batch.apart = !enabled;
    batch.show(view);
  };
  const position = new Matrix4();
  const expectTransform = (index: number, piece: Mesh) => {
    mesh.getMatrixAt(index, position);
    expect(position.elements).toEqual(piece.matrixWorld.elements);
  };
  const single = () => pieces.map(s => s.parent === tile);
  batch.take(tile);
  batch.settle();
  update(true);
  const mesh = scene.children.find((m): m is InstancedMesh => m instanceof InstancedMesh)!;
  expect(mesh.count).toBe(3);
  expect(single()).toEqual([false,false,false]);
  expectTransform(0, pieces[0]);
  expectTransform(2, pieces[2]);
  const faded = stone.clone();
  pieces[1].material = faded;
  update(true);
  expect(mesh.count).toBe(2);
  expect(single()).toEqual([false,true,false]);
  expectTransform(1, pieces[2]);
  update(false);
  expect(mesh.visible).toBe(false);
  expect(single()).toEqual([true,true,true]);
  // Go back to one draw as the player leaves cover, without rebuilding the tile.
  update(true);
  expect(mesh.count).toBe(2);
  pieces[1].material = stone;
  update(true);
  expect(mesh.count).toBe(3);
  expect(single()).toEqual([false,false,false]);
  expectTransform(1, pieces[1]);
  batch.dispose();
  expect(mesh.parent).toBeNull();
  geometry.dispose();
  stone.dispose();
  faded.dispose();
});
