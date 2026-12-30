import { describe, it, expect } from 'vitest';
import { Interest } from '../../server/world/interest';
import { Zone } from '../../src/world/zone';
import { type Calling, moves } from '../../src/world/callings';
import { HZ, key } from '../../src/world/protocol';
import { camps, offset } from '../../src/world/shore';
import { fighter } from './arena';
import { actionTip, nextSoul, rebate, rebateCap } from '../../src/world/resources';
import { shown } from './spoken';
import { speakers } from '../../src/i18n';
import { reader } from '../../src/ui/words';

function ground(calling: Calling, preview = true, count = 0) {
  const z = new Zone('shore','resources',preview);
  z.mobs.clear();
  z.activeCamps = [0];
  const p = z.join('p',fighter(calling),camps[0]);
  p.auto = false;
  const foes = Array.from({length:count}, () => z.spawn('brute',offset(p,0,1.6)));
  for (const m of foes) m.hp = m.max = 5000;
  const step = (keys = 0) => {
    for (const m of foes) Object.assign(m,offset(p,0,1.6),{next:z.t+HZ,warn:0});
    p.input = {x:0,z:0,keys};
    p.lastInput = z.t;
    z.step();
  };
  const frame = () => new Interest().frame(z,p,0);
  return {p,z,step,frame,foes};
}

describe('the second button in area previews', () => {
  it('says when there was no target without spending a cooldown, but lets a brush draw', () => {
    for (const calling of ['fist','sword','seal'] as const) {
      const {p,z,step,frame} = ground(calling);
      step(key.cast);
      if (calling === 'seal') {
        expect(p.cast).toBeGreaterThan(z.t);
        expect(z.events.some(e => e.type === 'cast')).toBe(true);
        expect(frame().noTarget).toBeUndefined();
      } else {
        expect(frame().noTarget).toBe(true);
        expect(p.cast).toBe(0);
        const m = z.spawn('brute',offset(p,0,1.7));
        step(key.cast);
        expect(frame().noTarget).toBeUndefined();
        expect(frame().cast).toBe(moves[calling].rest * HZ);
        z.mobs.delete(m.id);
        step(key.cast);
        expect(frame().noTarget).toBeUndefined();
      }
    }
  });
  it('does not signal a miss on the public path or after the hint expired', () => {
    const old = ground('fist',false);
    old.step(key.cast);
    expect(old.frame().noTarget).toBeUndefined();
    const a = ground('sword');
    a.step(key.cast);
    for(let i=0;i<2*HZ;i++) a.step();
    expect(a.frame().noTarget).toBeUndefined();
  });
  it('cuts the deadline at most once per landed hand strike and resets the limit on the next cast', () => {
    const {p,z,step,foes,frame} = ground('fist',true,3);
    step(key.cast);
    const original = p.cast;
    for (let i=0;i<40;i++) step();
    expect(p.cast).toBe(original);
    for (let strike=1;strike<=4;strike++) {
      while (z.t < p.until) step();
      step(key.slash);
      const contact = p.hitAt;
      while (z.t < contact) step();
      expect(p.cast).toBe(original - Math.min(rebateCap, strike * rebate));
      expect(frame().cast).toBe(Math.max(0,p.cast-z.t));
    }
    expect(foes.every(m => m.hp < m.max)).toBe(true);
    while(z.t < p.cast) step();
    step(key.cast);
    expect(p.rebated).toBe(0);
    expect(frame().cast).toBe(moves.fist.rest * HZ);
  });
  it('grants no discount for standing, missing, auto, a sword or the old rules', () => {
    for (const [kind,preview,n,auto] of [
      ['fist',true,0,false], ['fist',true,1,true], ['sword',true,1,false], ['fist',false,1,false],
    ] as const) {
      const {p,step} = ground(kind,preview,n);
      p.cast = HZ * 12;
      p.auto = auto;
      step(auto ? 0 : key.slash);
      for (let i = 1; i < HZ * 10; i++) step();
      expect(p.cast).toBe(HZ * 12);
    }
  });
  it('marks the next slot and shows at most one usable opportunity', () => {
    expect([0,11,12,23,24,35,36,47,48].map(nextSoul)).toEqual([
      'I · 12','I · 12','II · 24','II · 24','I · 36','I · 36','II · 48','II · 48','',
    ]);
    const f = {...ground('sword').frame(), turn:120, chase:110, still:12};
    expect(shown(actionTip(f,'body'))).toContain('Tá Lực');
    expect(shown(actionTip(f,'breath'))).toContain('Truy Ảnh');
    expect(shown(actionTip({...f,cast:120},'breath'))).not.toContain('Truy Ảnh');
    expect(shown(actionTip({...f,noTarget:true},'body'))).toBe('Cần mục tiêu');
    expect(shown(actionTip(f,undefined))).toBe('Tĩnh Thủy');
    expect(shown(actionTip({...f,areaPreview:undefined},'body'))).toBe('');
    const sooner = {...ground('fist').frame(), refund:18};
    expect(shown(actionTip(sooner))).toBe('Bớt 0,3s');
    expect(reader(speakers.en, undefined)(actionTip(sooner)!)).toBe('0.3s sooner');
  });
});

it('compares one repeated manual fist rotation against the same stationary 3000 HP target', () => {
  const rows = [false,true].map(preview => {
    const {p,step,z,foes} = ground('fist',preview,1);
    const foe = foes[0];
    foe.hp = foe.max = 3000;
    let casts = 0;
    while (foe.hp > 0 && z.t < HZ * 90) {
      const ready = p.until <= z.t+1;
      const pressing = ready && p.cast <= z.t+1;
      step(pressing ? key.cast : ready && p.cast - z.t > 12 ? key.slash : 0);
      if (pressing) casts++;
    }
    expect(foe.hp).toBeLessThanOrEqual(0);
    return {preview, casts, seconds:z.t/HZ};
  });
  console.log('Stationary fist rotation',rows);
  expect(rows[1].seconds / rows[0].seconds).toBeGreaterThan(0.9);
  expect(rows[1].seconds / rows[0].seconds).toBeLessThanOrEqual(1.05);
});
