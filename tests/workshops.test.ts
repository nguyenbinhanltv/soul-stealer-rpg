import { describe, expect, it } from 'vitest';
import { createSim } from '../src/game/sim';
import { freshSeal } from '../src/game/seal';
import { recorded } from '../src/game/tape';
import { createWorld } from '../src/game/world';
import { startWave } from '../src/game/waves';
import { raise, updateEnemies } from '../src/game/enemies';
import { shakePoise } from '../src/game/enemies/boss';
import { isRoaring, midwayHint, midwayOf } from '../src/engine/midway';
import { balanceOf } from '../src/engine/reels';
import { DAILY_MARK } from '../src/game/daily';
import { openFloor, pondLord, siteAt } from '../src/game/workshops/route';
import { beatSpot, railPath } from '../src/game/workshops/minds';
import { inInkGap, playWorkshop, shatter } from '../src/game/workshops/play';
import { ROLES, SITES, type Cast, type Site } from '../src/game/workshops/types';
import { walked } from '../src/engine/course';
import type { PlayerInput } from '../src/game/types';
import { lordOf } from '../src/game/signs';

const idle: PlayerInput = {
  moveX: 0,
  moveZ: 0,
  slash: false,
  dash: false,
  dashHeld: false,
  volley: false,
  volleyHeld: false,
  wheel: false,
  myriad: false,
  formation: false,
  cycleTarget: false,
  toggleAuto: false,
};

function scene(site: Site) {
  const w = createWorld();
  w.state.phase = 'playing';
  w.state.wave.number = 5;
  w.state.workshop = openFloor({ site, step: 5 }, 321, 5);
  startWave(w);
  const s = w.state.workshop!;
  const e = w.state.enemies[0];
  e.anim = 'idle';
  const p = w.state.player;
  const c: Cast = {
    x: -11,
    z: 3,
    tx: 11,
    tz: 3,
    move: 'ink',
    width: 0.78,
    reach: 14,
    damage: 8,
    owner: e.id,
    kind: e.kind,
    born: 0,
    due: 72,
    id: 1,
    angle: 0,
    gaps: 0,
  };
  s.casts.push(c);
  return { w, p, e, s, c };
}
function ward(site: Site, x: number, z: number, radius = 1) {
  const state = scene(site);
  const { w, p, c, s } = state;
  w.state.calling = 'seal';
  w.state.seal = freshSeal();
  w.state.seal.circle = { id: 98, x, z, radius, family: 'slash', beat: 0, next: 0, age: 0, grown: -1 };
  c.damage = 20;
  s.clock = c.due - 1;
  p.px = p.x = 6;
  p.pz = p.z = 3;
  return { ...state, hp: p.hp };
}

describe('Bày Trận in the workshops', () => {
  it('intercepts a direct strike once and reports the move, without earning a counter or a mark', () => {
    const { w, p, hp, s, c } = ward('paper', -2, 3);
    s.casts.push({ ...c, id: 2 });
    playWorkshop(w, true);
    expect(hp - p.hp).toBe(5);
    expect(w.events.filter((e) => e.type === 'playerHit')).toMatchObject([{ workshopMove: 'ink', workshopFoe: 'painter', damage: 5 }]);
    expect(s).toMatchObject({ feedback: 'sheltered', borrow: 'empty', stamps: [], successes: 0 });
    s.clock = s.feedbackUntil;
    playWorkshop(w, true);
    expect(s.feedback).toBeUndefined();
  });

  it('clears the remaining workshop attacks on the exact tick of a fatal stroke or shard', () => {
    for (const site of ['paper', 'kiln'] as const) {
      const { w, s, c, p, e } = ward(site, 9, 3);
      p.hp = 1;
      s.casts.push({ ...c, id: 2, due: c.due + 20 });
      if (site === 'kiln') {
        c.due += 30;
        const shard = { life: 20, vx: 0.2, vz: 0, damage: 20, group: 7, owner: e.id, kind: e.kind, foe: 'potter' as const };
        s.shards.push({ ...shard, x: p.x - 0.1, z: p.z }, { ...shard, x: -3, z: 0 });
      }
      playWorkshop(w, true);
      expect(w.state.phase).toBe('dead');
      expect(s.casts).toHaveLength(0);
      expect(s.shards).toHaveLength(0);
      expect(s.seal).toBeUndefined();
      expect(w.events.filter((v) => v.type === 'playerHit')).toMatchObject([
        { workshopFoe: site === 'paper' ? 'painter' : 'potter' },
      ]);
    }
  });

  it('does not protect behind the player, after expiry, while drawing or in a climb saved on the older rules', () => {
    for (const test of ['behind', 'expired', 'drawing', 'old']) {
      const { w, p, hp, s } = ward('paper', test === 'behind' ? 9 : 0, 3);
      if (test === 'expired' || test === 'drawing') w.state.seal!.circle = null;
      if (test === 'drawing') p.action = 'inscribe';
      s.options.legacySeal = test === 'old';
      playWorkshop(w, true);
      expect(hp - p.hp, test).toBe(20);
      expect(s.feedback).toBe('miss');
    }
  });

  it('follows each leg of a bent rail, ignoring the chord and the rail beyond impact', () => {
    for (const [x, z, saved] of [[-5, -5, true], [5, -2.5, true], [0, -6, false], [10, -5, false]] as const) {
      const { w, p, hp, c } = ward('puppet', x, z, 0.55);
      Object.assign(c, { move: 'rail', x: -8, z: -8, tx: 10, tz: -5 });
      p.px = p.x = 9;
      p.pz = p.z = -4.5;
      playWorkshop(w, true);
      expect(hp - p.hp, `${x},${z}`).toBe(saved ? 5 : 20);
    }
  });

  it('uses the peg landing position and leaves the pottery shield as the counter for shards', () => {
    for (const x of [-2, 6]) {
      const { w, p, hp, c } = ward('puppet', x, 3);
      Object.assign(c, { move: 'peg', tx: 6, tz: 3, reach: 2 });
      playWorkshop(w, true);
      expect(hp - p.hp).toBe(x === 6 ? 5 : 20);
    }
    const { w, p, hp, s, e } = ward('kiln', 6, 3);
    s.shards.push({ x: p.x - 0.1, z: p.z, life: 20, vx: 0.2, vz: 0, damage: 20, group: 7, owner: e.id, kind: e.kind });
    shatter(w, s);
    expect(hp - p.hp).toBe(20);
    expect(w.events).toContainEqual(expect.objectContaining({ type: 'playerHit', workshopMove: 'salvo' }));
    expect(s.shards).toHaveLength(0);
  });
});

describe('The four workshops', () => {
  it('opens every actual floor across two cycles, preserving the site on a season change', () => {
    const sim = createSim();
    sim.startRun({ seed: 321 });
    for (let wave = 1; wave <= 90; wave++) {
      sim.debug.gotoWave(wave);
      const s = sim.state;
      const site = siteAt(321, wave);
      sim.setBiome((['winter', 'summer', 'spring', 'autumn'] as const)[wave % 4]);
      expect(s.workshop?.site ?? null).toBe(site);
      if (wave <= 5) expect(s.workshop).toBeUndefined();
      else {
        expect(s.workshop?.shards).toHaveLength(0);
        expect(s.workshop?.casts).toHaveLength(0);
      }
      expect(s.wave.remaining).toBeGreaterThan(0);
      if (wave % 5 === 0) {
        if (site) expect(s.enemies[0].workshopRole).toBe(ROLES[site][2]);
        else expect(s.enemies[0].kind).toBe(pondLord(321, wave));
      } else if (site) {
        for (let t = 0; t < 45; t++) sim.step(idle);
        expect(s.enemies.some((e) => e.workshopRole)).toBe(true);
        expect(s.enemies.some((e) => e.kind === 'gate')).toBe(false);
      }
    }
  });
  it.each([10, 20, 30, 40])('shows the stagger and recovery of the workshop lord on floor %i', (floor) => {
    const w = createWorld();
    w.mainTower = true;
    const s = w.state;
    s.seed = 321;
    s.phase = 'playing';
    s.wave.number = floor;
    startWave(w);
    const host = s.enemies.find((e) => e.id === s.boss!.enemyId)!;
    expect(host.workshopRole).toBe(ROLES[siteAt(s.seed, floor)!][2]);
    host.anim = 'idle';
    shakePoise(w, host, 75);
    expect(balanceOf(host)).toEqual({ state: 'close', share: 0.76 });
    shakePoise(w, host, 25);
    expect(balanceOf(host)).toEqual({ state: 'reels', share: 1 });
    host.animTime = host.animDuration;
    updateEnemies(w);
    expect(balanceOf(host)?.state).toBe('steady');
    shakePoise(w, host, 100);
    expect(host.mind?.poise).toBe(0);
    expect(balanceOf(host)?.state).toBe('steady');
  });
  it('changes each lord to the second phase exactly once, even if the threshold is crossed during a windup', () => {
    for (const site of SITES) {
      const sim = createSim();
      sim.startRun({ seed: 321, biome: 'summer', workshop: { site, step: 5 } });
      sim.debug.setInvulnerable(true);
      for (let i = 0; i < 1000 && !sim.state.workshop?.casts.length; i++) sim.step(idle);
      expect(sim.state.workshop?.casts.length).toBeGreaterThan(0);
      const host = sim.state.enemies.find((e) => e.id === sim.state.boss!.enemyId)!;
      const cast = sim.state.workshop!.casts[0];
      expect(midwayHint(host)).toBe('workshopMidway');
      expect(midwayOf(sim.state.boss!)).toBe('ahead');
      sim.drainEvents();
      sim.debug.hurtBoss(0.51);
      let changes = 0;
      for (let i = 0; i < 400; i++) {
        sim.step(idle);
        for (const event of sim.drainEvents()) {
          if (event.type !== 'bossPhase') continue;
          changes++;
          expect(midwayOf(sim.state.boss!)).toBe('past');
          expect(isRoaring(host)).toBe(false);
          expect(balanceOf(host)).toEqual({ state: 'stands', share: 0 });
          expect(sim.state.workshop!.casts).toContain(cast);
          expect(host.anim).toBe('windup');
        }
      }
      expect(changes).toBe(1);
      expect(sim.state.boss?.phase).toBe(2);
    }
  });
  it('borrows a single stroke, glaze or rod by crossing the mark, without awarding points', () => {
    for (const site of ['paper', 'kiln', 'puppet'] as const) {
      const { w, s, c, p } = scene(site);
      w.state.wave.phase = 'fighting';
      s.borrow = 'earned';
      c.move = site === 'paper' ? 'ink' : site === 'kiln' ? 'salvo' : 'rail';
      c.born = 1;
      const points = w.state.rank.points;
      p.x = p.px = 4;
      p.z = p.pz = 0;
      playWorkshop(w, true);
      expect(s.borrow).toBe('ready');
      expect(s.seal?.target).toBe(c.id);
      p.x = 0;
      p.action = 'dash';
      playWorkshop(w, true);
      expect(s.borrow).toBe('spent');
      expect(s.seal).toBeUndefined();
      if (site === 'kiln') expect(s.tables.filter((t) => t.phase === 'shield')).toHaveLength(1);
      else expect(s.casts).toHaveLength(0);
      expect(w.state.rank.points).toBe(points);
      expect(s.successes).toBe(0);
    }
  });
  it('expires a seal when its target is gone and never transfers it to another stroke', () => {
    const { w, s, c } = scene('paper');
    w.state.wave.phase = 'fighting';
    s.borrow = 'earned';
    c.born = 1;
    playWorkshop(w, true);
    expect(s.seal?.target).toBe(c.id);
    s.casts[0] = { ...c, born: 2, id: 2 };
    playWorkshop(w, true);
    expect(s.seal).toBeUndefined();
    expect(s.borrow).toBe('spent');
  });
  it('reflects only once when two screens both catch the same volley', () => {
    const { w, s, e } = scene('kiln');
    for (const t of s.tables.slice(0, 2)) {
      t.phase = 'shield';
      s.shards.push({ x: t.x, z: t.z, life: 20, vx: 0, vz: 0.2, damage: 10, group: 7, owner: e.id, kind: e.kind });
    }
    shatter(w, s);
    expect(s.successes).toBe(1);
    expect(s.shards).toHaveLength(0);
    expect(s.tables.filter((t) => t.phase === 'cracked')).toHaveLength(2);
  });
  it('allows one borrowed answer on a later beat and never grants a second seal for that floor', () => {
    const { w, s, c, p } = scene('drum');
    w.state.wave.phase = 'fighting';
    s.borrow = 'earned';
    Object.assign(c, { move: 'beat', x: 0, z: 0, due: 1 });
    p.x = p.px = 3;
    p.z = p.pz = 0;
    playWorkshop(w, true);
    playWorkshop(w, true);
    expect(s.seal?.target).toBe(s.casts[0].id);
    p.action = 'dash';
    p.x = 1;
    playWorkshop(w, true);
    expect(s.borrow).toBe('spent');
    expect(s.casts[0].friendly).toBe(true);
    s.clock = s.casts[0].due - 1;
    playWorkshop(w, true);
    expect(s.seal).toBeUndefined();
    expect(s.successes).toBe(0);
    expect(s.casts).toHaveLength(0);
    expect(s.borrow).toBe('spent');
  });
  it('keeps all five pond lords, introduces the four sites once per cycle and also reconstructs the route', () => {
    for (let seed = 1; seed < 27; seed++) {
      const course = walked([], { workshop: { site: null, step: 1 }, seed, wave: 91, season: 'summer', cleared: false, lord: null });
      expect(course).toHaveLength(19);
      for (const start of [0, 45]) {
        const sites = new Set();
        for (let i = 0; i < 9; i++) {
          const n = start + i * 5 + 1;
          const site = siteAt(seed, n);
          expect(siteAt(seed, n + 4)).toBe(site);
          expect(course[(n - 1) / 5].site).toBe(site);
          if (i % 2 === 1) {
            expect(site).toBeTruthy();
            sites.add(site);
          } else {
            expect(site).toBeNull();
            expect(pondLord(seed, n)).toBe(lordOf(seed, 1 + (i / 2) * 5));
          }
        }
        expect(sites.size).toBe(4);
      }
      expect(course.at(-1)?.lord).toBeNull();
    }
  });
  it('keeps all 20 floors free of incompatible events and closes each boss lesson at the fifth', () => {
    for (const site of SITES) {
      const sim = createSim();
      sim.startRun({ workshop: { site, step: 1 }, seed: 321 });
      for (let i = 1; i <= 5; i++) {
        sim.debug.gotoWave(i);
        expect(sim.state.workshop?.site).toBe(site);
        expect(sim.state.ferry).toBeNull();
        expect(sim.state.army).toBeNull();
        expect(sim.state.grove.stalks.length).toBe(0);
        for (let t = 0; t < 45; t++) sim.step(idle);
        expect(sim.state.enemies.some((e) => e.kind === 'gate')).toBe(false);
        expect(sim.state.enemies.some((e) => e.workshopRole)).toBe(true);
        if (i === 4) expect(sim.state.enemies.some((e) => e.workshopElite)).toBe(true);
        if (i === 5) expect(sim.state.enemies[0].workshopRole).toBe(ROLES[site][2]);
      }
      sim.debug.hurtBoss(1);
      for (let i = 0; i < 420; i++) sim.step(idle);
      expect(sim.state.workshop?.complete).toBe(true);
      expect(sim.state.wave.number).toBe(5);
      expect(sim.state.workshop?.casts).toEqual([]);
    }
  });
  it('washes before the blade lands at 54, but not 55, and detects both lips of the cut', () => {
    for (const tick of [54, 55])
      for (const sign of [-1, 1]) {
        const { w, p, s, c } = scene('paper');
        s.clock = tick - 1;
        p.x = p.px = sign * 4;
        p.z = p.pz = 3;
        const hp = p.hp;
        while (s.clock < 72) playWorkshop(w, true);
        expect(p.hp === hp).toBe(tick === 54);
        if (tick === 54) {
          expect(inInkGap(c, { x: -sign * 4, z: 3 })).toBe(false);
          for (const edge of [-1, 1]) {
            expect(inInkGap(c, { x: sign * 4 + edge * 1.4, z: 3 })).toBe(true);
            expect(inInkGap(c, { x: sign * 4 + edge * 1.41, z: 3 })).toBe(false);
          }
        } else {
          expect(s.feedback).toBe('late');
          expect(s.ticks).toBe(1);
        }
      }
  });
  it('can walk to the gap after reacting, without dashing, in every season and calling', () => {
    for (const calling of ['sword', 'fist', 'seal'] as const) {
      for (const biome of ['spring', 'summer', 'autumn', 'winter'] as const) {
        for (const delay of [18, 34, 35]) {
          const sim = createSim();
          sim.startRun({ calling, seed: 321, biome, workshop: { site: 'paper', step: 5 } });
          sim.debug.gotoWave(5);
          const { player: p, enemies, workshop } = sim.state;
          Object.assign(p, { x: -1, px: -1, z: 4, pz: 4, autoSlash: false });
          const line = scene('paper').c;
          line.owner = enemies[0].id;
          workshop!.casts.push(line);
          const hp = p.hp;
          let reached = 0;
          for (let tick = 1; tick <= 72; tick++) {
            sim.step({ ...idle, moveX: tick > delay && p.x > -3.95 ? -1 : 0, moveZ: tick > delay && p.z > 3.07 ? -0.35 : 0 });
            if (!reached && p.x <= -3.95) reached = tick;
          }
          expect(workshop!.water[0]).toBe(delay + 20);
          expect(reached).toBe(delay + 31);
          expect(inInkGap(line, p)).toBe(delay <= 34);
          expect(p.hp === hp).toBe(delay <= 34);
        }
      }
    }
  });
  it('retains a washed opening on the second print and cancels a dead owner', () => {
    const { w, s, c, e } = scene('paper');
    c.repeat = true;
    s.water[0] = 54;
    s.clock = 71;
    playWorkshop(w, true);
    expect(s.casts[0].gaps).toBe(1);
    e.anim = 'death';
    playWorkshop(w, true);
    expect(s.casts).toHaveLength(0);
  });
  it('stops a salvo even across ticks, reflects once, admits a second group, then replenishes the wheel', () => {
    const { w, s, e } = scene('kiln');
    const table = s.tables[0];
    table.phase = 'shield';
    const shard = { x: table.x, z: table.z, life: 20, vx: 0, vz: 0.2, damage: 10, group: 7, owner: e.id, kind: e.kind };
    for (let i = 0; i < 6; i++) s.shards.push({ ...shard, z: table.z - 1.73 - i * 0.13 });
    s.shards.push({ ...shard, group: 8 });
    shatter(w, s);
    const after = e.hp;
    expect(after).toBeLessThan(e.maxHp);
    for (let i = 0; i < 8; i++) shatter(w, s);
    expect(e.hp).toBe(after);
    expect(s.shards.map((b) => b.group)).toEqual([8]);
    expect(table.phase).toBe('spent');
    s.clock += 160;
    shatter(w, s);
    expect(table.phase).toBe('wet');
  });
  it('locks the rod once and only grants a stamp for striking its master in a real climb', () => {
    const { w, p, s, c, e } = scene('puppet');
    s.options.site = null;
    c.move = 'rail';
    c.due = 100;
    railPath(c, 0);
    e.x = -6;
    e.z = -3;
    p.x = p.px = -4;
    p.z = p.pz = 3;
    s.clock = 57;
    playWorkshop(w, true);
    expect(c.branch).toBe(-1);
    p.x = p.px = 4;
    playWorkshop(w, true);
    expect(c.branch).toBe(-1);
    s.clock = 99;
    playWorkshop(w, true);
    expect(s.stamps).toEqual(['puppet']);
  });
  it('can wait on a print and answer without recursively recording a beat', () => {
    const { w, s, c, p } = scene('drum');
    Object.assign(c, { move: 'answer', x: 0, z: 0, due: 1 });
    Object.assign(p, beatSpot(c.angle));
    playWorkshop(w, true);
    expect(s.successes).toBe(1);
    expect(s.casts.length).toBe(0);
    expect(s.stamps).toEqual([]);
  });
  it('retains the pad choice for the lead buffalo while the calf takes the original branch', () => {
    const sim = createSim();
    sim.startRun({ seed: 321, biome: 'winter', workshop: { site: 'puppet', step: 4, demo: true } });
    for (let i = 0; i < 1100 && !sim.state.workshop?.casts.some((c) => c.calf); i++) sim.step(idle);
    const moves = sim.state.workshop!.casts;
    expect(moves.find((c) => c.calf)?.branch).toBe(0);
    expect(Math.abs(moves.find((c) => c.move === 'rail' && !c.calf)!.branch!)).toBe(1);
  });
  it('removes abandoned hazards even if the player no longer has a target', () => {
    const { w, s } = scene('paper');
    s.casts[0].owner = 999;
    playWorkshop(w, true);
    expect(s.casts.length).toBe(0);
    const e = raise(w, 'husk', 4, 0);
    expect(e.workshopRole).toBeUndefined();
  });
  it('replays a local tape from scratch without making one available for the board', () => {
    for (const calling of ['sword', 'fist', 'seal'] as const) {
      const sim = recorded(createSim()),
        back = recorded(createSim());
      const workshop = { site: 'paper' as const, step: 5 };
      sim.startRun({ seed: 321, calling, workshop });
      for (let i = 0; i < 700; i++) {
        sim.step({ ...idle, moveX: Math.sin(i / 45), moveZ: Math.cos(i / 45), dash: i % 90 === 0, volley: i % 80 === 0 });
        sim.drainEvents();
      }
      const next = back.resumeTape(sim.snapshotTape()!, 321, workshop);
      while (next()) back.drainEvents();
      expect(back.state).toEqual(sim.state);
      expect(sim.takeTape()).toBeNull();
      sim.startRun({ seed: 321, calling });
      expect(sim.state.workshop).toBeUndefined();
      expect(sim.takeTape()).not.toBeNull();
      sim.startRun({ seed: (DAILY_MARK << 16) >>> 0, workshop });
      expect(sim.state.workshop).toBeUndefined();
      sim.startRun({ seed: 321, workshop, vows: ['frail'] });
      expect(sim.state.workshop).toBeUndefined();
    }
  });
});
