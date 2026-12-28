import { expect, it } from 'vitest';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { StoneRow } from '../../src/render/worldQuality';
import { memberState, nextAtDock, aimedFrom } from '../../src/world/hub';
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
  const batch = new StoneRow(pieces);
  batch.update(true);
  expect(batch.mesh.count).toBe(3);
  expect(pieces.every(s => !s.visible)).toBe(true);
  const faded = stone.clone();
  pieces[1].material = faded;
  batch.update(true);
  expect(batch.mesh.count).toBe(2);
  expect(pieces.map(s => s.visible)).toEqual([false,true,false]);
  batch.update(false);
  expect(batch.mesh.visible).toBe(false);
  expect(pieces.every(s => s.visible)).toBe(true);
  batch.dispose();
  expect(batch.mesh.parent).toBeNull();
  geometry.dispose();
  stone.dispose();
  faded.dispose();
});
