import { IDLE } from './bot';
import { afterEach, expect, it, vi } from 'vitest';
import { BoxGeometry, Frustum, Matrix4 } from 'three';
import { shadowCells } from '../src/render/world/cells';
import { backup, restore } from '../src/engine/profile';
import { PracticeStats } from '../src/engine/practice';
import { createSim } from '../src/game/sim';
import { load, speakers } from '../src/i18n';

afterEach(() => vi.unstubAllGlobals());

it('preserves the colour index and drops a whole off-camera shadow cell', () => {
  const g = new BoxGeometry(1, 1, 1).translate(30, 0, 0);
  const original = g.index!.array.slice();
  const cells = shadowCells(g);
  cells.update(new Frustum().setFromProjectionMatrix(new Matrix4()));
  cells.mirror(new Frustum().setFromProjectionMatrix(new Matrix4()));
  expect(g.drawRange.count).toBe(0);
  cells.mirror(null);
  expect(g.drawRange.count).toBe(original.length);
  cells.shadow();
  expect(g.drawRange.count).toBe(0);
  cells.colour();
  expect(g.drawRange).toEqual({ start: 0, count: original.length });
  expect(g.index!.array.slice(0, original.length)).toEqual(original);
});

it('accepts legacy sections without moving identity or importing an invalid backup', () => {
  const saved = new Map([['hon-kiem.arms','pair'], ['hon-kiem.sound','off'], ['hon-kiem.ticket','secret']]);
  vi.stubGlobal('localStorage', { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string,v: string) => saved.set(k,v) });
  const file = backup();
  expect(file).not.toContain('secret');
  saved.clear();
  expect(() => restore(file.replace('"pair"', '"bogus"'))).toThrow();
  expect(saved.size).toBe(0);
  restore(file);
  expect(saved.get('hon-kiem.arms')).toBe('pair');
  expect(saved.get('hon-kiem.settings')).toContain('off');
});

it('coaches a single edge and distinguishes a missed window from an action lock', () => {
  const stats = new PracticeStats();
  const player = createSim().state.player;
  player.threatId = 5;
  player.threatIn = 0.4;
  stats.coach(1, player, true);
  expect(stats.feedback).toContain('early');
  stats.coach(2, player, true);
  expect(stats.attempts).toBe(1);
  stats.coach(3, player, false);
  player.threatId = 0;
  stats.coach(28, player, true);
  expect(stats.feedback).toContain('17 ms late');
  stats.coach(30, player, false);
  player.action = 'dash';
  player.threatId = 2;
  stats.coach(50, player, true);
  expect(stats.feedback).toContain('locked');
});

it('only fixes the requested dash direction in the opt-in Sandbox', () => {
  for (const hold of [false, true]) {
    const sim = createSim();
    sim.startRun({ seed: 123 });
    sim.debug.holdDashDirection(hold);
    sim.state.player.dashCooldownLeft = 0.04;
    sim.step({ ...IDLE, dash: true, moveX: 1 });
    sim.step({ ...IDLE, moveX: -1 });
    sim.step({ ...IDLE, moveX: -1 });
    const dash = sim.drainEvents().find(e => e.type === 'dash');
    expect(dash?.dirX).toBe(hold ? 1 : -1);
  }
});

it('steps a replay across season and input changes in exact tick order', async () => {
  const { recorded, openTape } = await import('../src/game/tape');
  const sim = recorded(createSim());
  sim.startRun({ seed: 123 });
  for (let i = 0; i < 200; i++) {
    if (i === 120) sim.setBiome('winter');
    sim.step({ ...IDLE, moveX: i < 80 ? 0.65 : -0.6, dash: i === 30 });
  }
  const viewer = createSim();
  const next = openTape(viewer, sim.takeTape()!, 123);
  let ticks = 0;
  while (next()) ticks++;
  expect(ticks).toBe(200);
  expect(viewer.state).toEqual(sim.state);
});

it('keeps ten summaries and counts only qualifying damage for cosmetic seals', async () => {
  const { archive, blankMastery, journal, titleFor, train } = await import('../src/engine/history');
  const { outcomeOf } = await import('../src/game/replay');
  const data = new Map<string,string>();
  vi.stubGlobal('localStorage', { getItem: (key: string) => data.get(key), setItem: (key: string, s: string) => data.set(key,s) });
  const hits = blankMastery();
  train(hits, { type: 'hit', source: 'pierce', warded: false, damage: 20, enemyId: 3, x: 0, y: 0, z: 0, dirX: 1, dirZ: 0, strong: false, crit: false });
  for (let i = 0; i < 12; i++) archive({ ...outcomeOf(createSim().state), seed: i, at: i, taken: 0, downfall: null, ticks: 60, rules: 'test' }, new Uint8Array([1,2]), hits);
  expect(journal().entries).toHaveLength(10);
  expect(journal().mastery.pierce).toBe(12);
  await load('en');
  expect(titleFor(speakers.en, 250)).toContain('Adept');
});

it('rehearses the chosen Warden pattern and saved synergy without a score tape', async () => {
  const { recorded } = await import('../src/game/tape');
  const { rehearse } = await import('../src/engine/practice');
  const sim = recorded(createSim());
  rehearse(sim, { biome:'spring', blade:'standard', wave:1, safe:true, bond:'storm', formation:'geese', pattern:'leap' });
  expect(sim.state.wave.number).toBe(5);
  expect(sim.state.formation.id).toBe('geese');
  expect(sim.state.blessings.gale).toBe(1);
  expect(sim.state.blessings.thunder).toBe(1);
  const moves: string[] = [];
  for (let i = 0; i < 850; i++) {
    sim.step(IDLE);
    for (const e of sim.drainEvents()) if (e.type === 'enemyWindup') moves.push(e.attack);
  }
  expect(moves.length).toBeGreaterThanOrEqual(2);
  expect(moves.every(move => move === 'leap')).toBe(true);
  expect(sim.takeTape()).toBeNull();
});

it('continues a saved tape and records later input without double quantizing stick axes', async () => {
  const { recorded, playTape } = await import('../src/game/tape');
  const { saveCheckpoint, checkpoint, clearCheckpoint } = await import('../src/engine/checkpoint');
  const data = new Map<string,string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k), setItem: (k: string,v: string) => data.set(k,v), removeItem: (k: string) => data.delete(k) });
  const sim = recorded(createSim());
  sim.startRun({ seed: 404 });
  for (let tick = 0; tick < 450; tick++) {
    if (tick === 200) sim.setBiome('summer');
    sim.step({ ...IDLE, moveX: Math.sin(tick), moveZ: Math.cos(tick), dash: tick === 350 });
  }
  expect(saveCheckpoint('a', sim.state, sim.snapshotTape())).toBe(true);
  expect(checkpoint('b')).toBeNull();
  const file = checkpoint('a')!;
  const restored = recorded(createSim());
  const next = restored.resumeTape(Uint8Array.from(atob(file.tape), c => c.charCodeAt(0)), file.seed);
  while (next()) restored.drainEvents();
  expect(restored.state).toEqual(sim.state);
  sim.step(IDLE);
  restored.step(IDLE);
  const test = createSim();
  playTape(test, restored.takeTape()!, file.seed, () => test.drainEvents());
  expect(test.state).toEqual(sim.state);
  clearCheckpoint();
  expect(checkpoint('a')).toBeNull();
});

it('counts UTC streaks once each day and rotates a personal challenge on Monday', async () => {
  const { weekly } = await import('../src/engine/weekly');
  const { outcomeOf } = await import('../src/game/replay');
  const data = new Map<string,string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k), setItem: (k: string,v: string) => data.set(k,v) });
  const sunday = Date.UTC(2026, 2, 1, 23, 59);
  const run = outcomeOf(createSim().state);
  Object.assign(run, { kills: 100, wave: 10, time: 610 });
  run.details.bosses = 3;
  for (let i = 0; i < 3; i++) weekly(sunday, run);
  expect(weekly(sunday)).toMatchObject({ earned: true, streak: 1 });
  expect(weekly(sunday + 60000)).toMatchObject({ earned: false, progress: 0, streak: 1 });
  expect(weekly(sunday + 60000, run).streak).toBe(2);
  expect(weekly(sunday + 4 * 86400000).streak).toBe(0);
});
