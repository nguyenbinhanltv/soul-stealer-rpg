import { expect, it } from 'vitest';
import { Interest } from '../../server/world/interest';
import { freshHero } from '../../src/world/build';
import { Zone } from '../../src/world/zone';
import { camps } from '../../src/world/shore';
import { Warnings, bearing, gateCue } from '../../src/world/warnings';
import { voiceLimit } from '../../src/audio/voices';

it('signals a locked wisp once, without warning a bystander or accepting expired frames', () => {
  const z = new Zone('shore','a',true);
  const p = z.join('a',freshHero('An'),camps[0]);
  const w = z.spawn('wisp',{x:p.x-10,z:p.z});
  w.warn=50;w.target='a';
  const f=new Interest().frame(z,p,0);
  const a = new Warnings();
  expect(a.read({...f,aimed:[]},p,[w])).toEqual([]);
  expect(a.read(f,p,[w])).toEqual([w]);
  expect(a.read(f,p,[w])).toEqual([]);
  expect(a.live).toEqual([w]);
  expect(a.read({...f,tick:50},p,[w])).toEqual([]);
  expect(a.live).toHaveLength(0);
  expect(a.read({...f,tick:35},p,[w])).toEqual([]);
  a.reset();
  expect(a.read({...f, tick: 49, transit: 2},p,[w])).toEqual([]);
  a.reset();
  expect(a.read(f,p,[w])).toEqual([w]);
  expect(a.read({...f,areaPreview:undefined},p,[w])).toEqual([]);
  expect(a.live).toEqual([]);
});
it('remembers the gate ending only in the area trial, never replaying a result on join', () => {
  const z = new Zone('shore','x',true);
  z.gate.phase='fight';
  z.gate.end=1;
  z.step();
  const info = z.gateInfo('a');
  expect(info.result).toBe('lost');
  expect(gateCue('fight',info)).toBe('death');
  expect(gateCue('fight',{...info,result:'won'})).toBe('clear');
  expect(gateCue(undefined,info)).toBeUndefined();
  expect(gateCue('rest',info)).toBeUndefined();
  expect(gateCue('ready',{...info,phase:'calling'})).toBe('gong');
});

it('reserves effects voices for local answers and incoming danger', () => {
  expect(voiceLimit('remote')).toBe(12);
  expect(voiceLimit('local')).toBe(20);
  expect(voiceLimit('danger')).toBe(24);
});
it('points to the right side without depending on color, and omits on-screen sources', () => {
  expect(bearing(284,160,568,320)).toBeUndefined();
  expect(bearing(690,160,568,320)?.label).toBe('→');
  expect(bearing(-300,-300,568,320)?.label).toBe('↖');
  expect(bearing(284,510,568,320)?.label).toBe('↓');
});
it('clears a public warning when the monster turns away', () => {
  const z=new Zone('shore','b',true);
  const p=z.join('a',freshHero('An'),camps[0]);
  const m=z.spawn('brute',{x:p.x,z:p.z-2});
  m.face=0;m.warn=25;m.radius=3.5;
  const a=new Warnings(), f=new Interest().frame(z,p,0);
  expect(a.read(f,p,[m])).toEqual([m]);
  expect(a.read(f,p,[{...m,face:Math.PI}])).toEqual([]);
  expect(a.live).toHaveLength(0);
});
