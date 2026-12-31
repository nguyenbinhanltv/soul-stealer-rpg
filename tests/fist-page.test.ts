/** What the page makes of a run of the fist fighter: what is fetched for him and when, and what is heard, felt and seen of blows without a blade. */
import { Scene } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { cueFor } from '../src/audio/cues';
import { SOUNDS } from '../src/audio/sounds';
import { AssetScheduler, comesWith, family, groups } from '../src/engine/AssetScheduler';
import { Feeling } from '../src/engine/feel';
import { feelOf } from '../src/engine/fighters';
import { CALLING_ORDER } from '../src/game/config';
import { createSim } from '../src/game/sim';
import { lordOf } from '../src/game/signs';
import type { CallingId, GameEvent, LordKind, SimState } from '../src/game/types';
import { openingOf } from '../src/render/assets';
import { callingIn, figureOf, FIGURES, figuresIn, reflectionOf } from '../src/render/figures';
import { cuts } from '../src/render/bladed';
import type { FrameInfo, RenderContext } from '../src/render/contracts';
import { LATE_MODELS, Latecomer, modelsOf } from '../src/render/late';
import { Severed } from '../src/render/severed';
import { heard, skills } from '../src/world/crafts/fist';
import type { BodyId } from '../src/world/bodies';
import type { Heard } from '../src/world/frames';
import { FistBot } from './bot';
import { Field, only } from './field';

/** Everything that happens in so many seconds of his, played by a bot. */
function fight(seed: number, seconds: number, wave = 6): GameEvent[] {
  const field = new Field({ seed, waves: true });
  field.sim.startRun({ seed, calling: 'fist' });
  field.sim.debug.gotoWave(wave);
  field.sim.debug.setInvulnerable(true);
  const bot = new FistBot(seed);
  return Array.from({ length: seconds * 60 }, () => field.tap(bot.decide(field.state))).flat();
}
const played = fight(5, 90);
const slash: GameEvent = { type: 'slash', x: 1, z: 0, facing: 0, combo: 0, form: 'fall', range: 3, halfAngle: 1, duration: 0.3, burst: false, drawn: false };

describe('what is fetched for him', () => {
  it('every calling opens with its own models and nobody else\'s', () => {
    for (const calling of CALLING_ORDER) {
      const opening = openingOf(figureOf(calling));
      for (const other of CALLING_ORDER) for (const model of modelsOf(figureOf(other))) expect(opening.includes(model), `${calling} ${model}`).toBe(other === calling);
      // Nor with the other one of its own.
      expect(figuresIn(calling).filter((figure) => opening.includes(figure))).toEqual([figureOf(calling)]);
      for (const model of LATE_MODELS) expect(opening).not.toContain(model);
    }
    // Nothing else tells them apart.
    const common = CALLING_ORDER.map((id) => openingOf(figureOf(id)).filter((name) => !modelsOf(figureOf(id)).includes(name)).sort());
    for (const all of common) expect(all).toEqual(common[0]);
  });

  /** A run on its way to such a lord. The first is the same for everybody, so this is the second. */
  const SECOND = 6;
  const before = (calling: CallingId, kind: LordKind) => {
    const seed = Array.from({ length: 60 }, (_, i) => i + 1).find((n) => lordOf(n, SECOND) === kind)!;
    const sim = createSim();
    sim.startRun({ seed, calling });
    sim.state.wave.number = SECOND;
    return sim;
  };
  /** All that is fetched if nobody asks for anything. */
  const unasked = (calling: CallingId, { state }: { state: Readonly<SimState> }) => {
    const plan = new AssetScheduler(figureOf(calling), {});
    const all: string[] = [];
    for (let pack = plan.next(state); pack; pack = plan.next(state)) {
      all.push(pack);
      plan.ready.add(pack);
    }
    return all;
  };

  it('the ronin comes for the fist fighter only if his reflection is the next lord, and the fist fighter never comes for the ronin', () => {
    expect(unasked('sword', before('sword', 'dragon'))).toEqual(['lords', 'crowd', 'field']);
    expect(unasked('sword', before('sword', 'rival')).filter((pack) => pack.startsWith('fist'))).toEqual([]);
    expect(unasked('fist', before('fist', 'dragon'))).toEqual(['lords', 'crowd', 'field']);
    expect(unasked('fist', before('fist', 'rival'))[0]).toBe(reflectionOf('fist'));
  });

  it('a fight waits for whoever plays, and for a rival or his soul', () => {
    const sim = before('fist', 'dragon');
    const plan = new AssetScheduler(figureOf('sword'));
    expect(plan.needed(sim.state)).toBe(figureOf('fist'));
    plan.ready.add(figureOf('fist'));
    expect(plan.needed(sim.state)).toBeUndefined();
    const alone = new AssetScheduler(figureOf('fist'));
    sim.debug.spawn('rival', 3, 3);
    expect(alone.needed(sim.state)).toBe(reflectionOf('fist'));
    alone.ready.add(reflectionOf('fist'));
    expect(alone.needed(sim.state)).toBeUndefined();
  });

  it('whoever changes between man and woman waits for the other one, and so does whoever meets himself', () => {
    const self: { body?: BodyId } = {};
    const plan = new AssetScheduler(figureOf('fist'), self);
    const { state } = before('fist', 'dragon');
    expect(plan.needed(state)).toBeUndefined();
    self.body = 'female';
    expect(plan.needed(state)).toBe('fist-f');
    plan.ready.add('fist-f');
    expect(plan.needed(state)).toBeUndefined();
    const mirror = new AssetScheduler(figureOf('sword', 'female'), self);
    const met = before('sword', 'dragon');
    met.debug.spawn('rival', 3, 3);
    // Tâm Ma is whoever looks at him, and a man to everybody else.
    expect(mirror.needed(met.state)).toBeUndefined();
    expect([reflectionOf('sword', 'female'), reflectionOf('fist', 'female'), reflectionOf('seal')]).toEqual(['sword-f', 'sword-m', 'sword-m']);
  });

  it('what is drawn of him alone waits for his own models', () => {
    for (const figure of FIGURES) {
      expect(family(`${figure} figure`)).toBe(figure);
      expect(groups[figure]).toEqual(modelsOf(figure));
      for (const calling of CALLING_ORDER) expect(comesWith(`${calling} effects`, figure)).toBe(callingIn(figure) === calling);
    }
    for (const name of ['rival', 'guardian rival']) for (const figure of figuresIn('sword')) expect(family(name, figure)).toBe(figure);
  });

  it('and is hidden and told nothing while somebody else plays', () => {
    const inner = { name: 'inner', onEvent: vi.fn(), update: vi.fn(), dispose: vi.fn() };
    const scene = new Scene();
    const system = new Latecomer({ scene } as unknown as RenderContext, 'fist effects', () => inner, ({ calling }) => calling === 'fist').open();
    const as = (calling: CallingId) => ({ calling }) as SimState;
    system.onEvent(slash, as('sword'));
    system.update({} as FrameInfo, as('sword'));
    expect(scene.children[0].visible).toBe(false);
    expect(inner.onEvent).not.toHaveBeenCalled();
    expect(inner.update).not.toHaveBeenCalled();
    system.onEvent(slash, as('fist'));
    system.update({} as FrameInfo, as('fist'));
    expect(scene.children[0].visible).toBe(true);
    expect(inner.onEvent).toHaveBeenCalledOnce();
    expect(inner.update).toHaveBeenCalledOnce();
  });
});

describe('what is heard of him', () => {
  const acts = only(played, 'act');

  it('every skill sounds as in the open world, at the same moments', () => {
    expect(new Set(acts.map(({ skill }) => skill)).size).toBeGreaterThan(4);
    for (const act of acts) {
      const wanted: Heard | null | undefined = act.skill === 'rush' ? skills.rush.marks.sound[act.stage] : heard(act.skill, act.stage);
      expect(cueFor(act, false, 'fist'), `${act.skill} ${act.stage}`).toEqual(wanted ? { sound: wanted.name, rate: wanted.rate, gain: wanted.gain, x: act.x } : null);
    }
  });

  it('a fist meets a body where a blade would cut it, and the ground he strikes is heard once', () => {
    const [hit] = only(played, 'hit').filter(({ source, crit }) => source === 'katana' && !crit);
    expect(cueFor(hit, false, 'fist')).toMatchObject({ sound: 'fist' });
    expect(cueFor(hit)).not.toMatchObject({ sound: 'fist' });
    const ground = { type: 'groundImpact', x: 0, z: 0, radius: 3, hostile: false } as unknown as GameEvent;
    expect(cueFor(ground, false, 'fist')).toBeNull();
    expect(cueFor({ ...ground, hostile: true } as GameEvent, false, 'fist')).toMatchObject({ sound: 'boom' });
  });

  it('a whole fight of his has only known sounds at sane pitches', () => {
    for (const event of played) {
      const cue = cueFor(event, false, 'fist');
      if (!cue) continue;
      expect(SOUNDS).toHaveProperty(cue.sound);
      expect(cue.rate ?? 1).toBeGreaterThan(0.4);
      expect(cue.rate ?? 1).toBeLessThan(2.6);
    }
  });
});

describe('what is felt and seen of him', () => {
  it('his great blows push the view the way they go, harder if they meet somebody', () => {
    const push = (count: number) => feelOf('fist', { type: 'act', skill: 'rush', stage: 2, x: 0, z: 0, toX: 0, toZ: 2, facing: 0, family: 'crush', count })!;
    expect(push(1).kick!.slice(0, 2)).toEqual([0, 1]);
    expect(push(1).kick![2]).toBeGreaterThan(push(0).kick![2]);
    expect(push(1).stop).toBeGreaterThan(0);
    expect(push(0).stop).toBeUndefined();
  });

  it('every number is one the camera and the clock can take', () => {
    const feeling = new Feeling((act) => feelOf('fist', act));
    for (const event of played) {
      const feel = feeling.of(event);
      for (const value of [feel?.shake ?? 0, feel?.stop ?? 0, ...(feel?.kick ?? [])]) expect(Number.isFinite(value)).toBe(true);
      expect(feel?.shake ?? 0).toBeLessThanOrEqual(1);
    }
  });

  it('nobody falls in two under his hands, but does so by the lord who serves him', () => {
    expect([cuts({ calling: 'sword' }), cuts({ calling: 'fist' })]).toEqual([true, false]);
    const severed = new Severed();
    const under = played.filter((event) => severed.read(event, true));
    expect(only(played, 'kill').length).toBeGreaterThan(10);
    expect(under).toHaveLength(0);
    const hit = only(played, 'hit')[0];
    const kill = { type: 'kill', enemyId: hit.enemyId, kind: 'husk', x: 0, y: 1, z: 0, trait: null } as GameEvent;
    severed.read({ ...hit, source: 'guard' }, true);
    expect(severed.read(kill, true)).not.toBeNull();
  });
});
