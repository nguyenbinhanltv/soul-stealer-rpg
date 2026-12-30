import { expect, it, vi } from 'vitest';
import { Soundscape } from '../../src/audio/Soundscape';
import { Interest } from '../../server/world/interest';
import { freshHero } from '../../src/world/build';
import { Zone } from '../../src/world/zone';
import { say } from '../../src/world/say';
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

it('keeps two incoming attacks within one sound cooldown but never replays a repeated frame', () => {
  const z = new Zone('shore', 'b', true);
  const p = z.join('An', freshHero('An'), camps[0]);
  const left = z.spawn('wisp', { x: p.x - 8, z: p.z });
  const right = z.spawn('wisp', { x: p.x + 8, z: p.z });
  left.warn = 50;
  right.warn = 47;
  const f = { ...new Interest().frame(z, p, 0), aimed: [left.id, right.id] };
  const alarms = new Warnings();
  const first = alarms.read(f, p, [left, right]);
  expect(first).toEqual([right, left]);
  expect(alarms.read(f, p, [right, left])).toEqual([]);

  vi.stubGlobal('window', new EventTarget());
  try {
    const audio = new Soundscape('full');
    const play = vi.fn();
    const context = { state: 'running', currentTime: 1, close: async () => {} };
    Object.assign(audio, { mixer: { context }, bank: { soundOf: () => ({ rest: 0.12 }) }, play });
    for (const a of first) {
      audio.effect({ sound: 'warn', x: a.x }, p.x, 'spring', 0, 'danger');
      context.currentTime += 0.05;
    }
    expect(play.mock.calls.map(c => c[4])).toEqual([8, -8]);
    for (const priority of ['local', 'remote', undefined] as const) {
      play.mockClear();
      audio.effect({ sound: 'warn' }, p.x, 'spring', 0, priority);
      audio.effect({ sound: 'warn' }, p.x, 'spring', 0, priority);
      expect(play).toHaveBeenCalledTimes(1);
    }
    Object.assign(audio, { playing: 24 });
    context.currentTime += 1;
    play.mockClear();
    audio.effect({ sound: 'warn' }, p.x, 'spring', 0, 'danger');
    expect(play).not.toHaveBeenCalled();
    audio.dispose();
  } finally {
    vi.unstubAllGlobals();
  }
});

it('reserves effects voices for local answers and incoming danger', () => {
  expect(voiceLimit('remote')).toBe(12);
  expect(voiceLimit('local')).toBe(20);
  expect(voiceLimit('danger')).toBe(24);
});
it('points to the right side without depending on color, and omits on-screen sources', () => {
  expect(bearing(284,160,568,320)).toBeUndefined();
  expect(bearing(690,160,568,320)?.direction).toEqual({name:say('field.right'),turn:0});
  expect(bearing(-300,-300,568,320)?.direction).toEqual({name:say('field.upLeft'),turn:5});
  expect(bearing(284,510,568,320)?.direction).toEqual({name:say('field.down'),turn:2});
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
