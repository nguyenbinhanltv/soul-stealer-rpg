/** What a calling is, as far as the rules of the Tower ask: all of it is taken from its description, and the run says which one it is. */
import { afterEach, describe, expect, it } from 'vitest';
import { CALLINGS } from '../src/game/callings';
import type { Blow, Calling } from '../src/game/callings/calling';
import { sword } from '../src/game/callings/sword';
import { ARMS, BIOME_ORDER, BLESSING_ORDER, CALLING_ORDER, FORMS, IAIDO, MAX_BLESSING, PARRY, PLAYER, SLASH, TICK } from '../src/game/config';
import { DAILY_MARK, dailyTerms } from '../src/game/daily';
import { outcomeOf, replay } from '../src/game/replay';
import { lordOf, omenOf } from '../src/game/signs';
import { createSim } from '../src/game/sim';
import { openTape, recorded } from '../src/game/tape';
import type { BlessingId, PlayerInput } from '../src/game/types';
import { Bot } from './bot';
import { Field } from './field';

afterEach(() => void (CALLINGS.sword = sword));

/** Somebody else goes by the name of the swordsman until the test is over. */
const become = (change: Partial<Calling>) => void (CALLINGS.sword = { ...sword, ...change });
const FOREVER = 1e9;

describe('the calling of a run', () => {
  const play = (seconds: number, seed = 5) => {
    const sim = recorded(createSim());
    sim.startRun({ seed, biome: 'autumn', arms: 'moon', calling: 'sword' });
    const bot = new Bot(seed);
    for (let i = 0; i < seconds / TICK; i++) {
      sim.step(bot.decide(sim.state));
      sim.drainEvents();
    }
    return { outcome: outcomeOf(sim.state), tape: sim.takeTape()! };
  };

  it('stands in the state, in what the run comes to and at the head of its tape', () => {
    const { outcome, tape } = play(30);
    expect(outcome.details.calling).toBe('sword');
    expect([...tape.slice(0, 4)]).toEqual([128, BIOME_ORDER.indexOf('autumn'), 1, 1]);
    expect(replay(tape, 5, FOREVER)).toEqual(outcome);
    const sim = createSim();
    openTape(sim, tape, 5);
    expect(sim.state).toMatchObject({ calling: 'sword', arms: 'moon', biome: 'autumn' });
  });

  it('is the swordsman where nothing is said about it: a tape from before begins with the season', () => {
    const { outcome, tape } = play(30);
    expect(replay(tape.slice(1), 5, FOREVER)).toEqual(outcome);
    expect(new Field().state.calling).toBe('sword');
  });

  it('is none that these rules do not know', () => {
    const { tape } = play(1);
    for (const head of [128 + CALLING_ORDER.length, 255, 127, BIOME_ORDER.length]) expect(() => replay(Uint8Array.from([head, ...tape.slice(1)]), 5, FOREVER), String(head)).toThrow('not a tape');
    for (const short of [[128], [128, 0], [128, 0, 1]]) expect(() => replay(Uint8Array.from(short), 5, FOREVER)).toThrow('not a tape');
    // Rules from before took the first byte for the season, of which there are four, and turn down a tape that has a calling.
    expect(tape[0]).toBeGreaterThanOrEqual(BIOME_ORDER.length);
  });

  it('is his own choice in the trial of the day as well, which decides all the rest', () => {
    const seed = DAILY_MARK * 65536 + 7, sim = createSim();
    sim.startRun({ seed, calling: 'sword' });
    const { arms, biome } = dailyTerms(seed);
    expect(sim.state).toMatchObject({ calling: 'sword', arms, biome });
  });

  it('knows every calling that has a name, by its own', () => {
    expect(Object.keys(CALLINGS)).toEqual(CALLING_ORDER);
    for (const id of CALLING_ORDER) expect(CALLINGS[id].id).toBe(id);
  });
});

describe('the swordsman', () => {
  it('is what the numbers of the Tower say', () => {
    const { health, speed, strength, crit, blows, forms, drawn, gifts, posture } = sword;
    expect({ health, speed, strength, crit }).toEqual({ health: PLAYER.maxHp, speed: PLAYER.speed, strength: SLASH.damage, crit: { chance: SLASH.critChance, harm: SLASH.critMul } });
    expect(blows.map(({ lasts }) => lasts)).toEqual(SLASH.duration);
    expect(blows.map(({ damage }) => damage)).toEqual(SLASH.comboMul);
    for (const form of ['fall', 'thrust', 'whirl', 'rise'] as const) expect(forms![form]).toMatchObject({ ...FORMS[form], lands: SLASH.hitAt, reach: SLASH.triggerRange, poise: 0, sure: false });
    expect(Object.values(forms!).filter(({ lifts }) => lifts)).toEqual([forms!.rise]);
    expect(drawn).toMatchObject({ lasts: IAIDO.lasts, lands: IAIDO.hitAt, reach: IAIDO.trigger, range: IAIDO.range, damage: IAIDO.damage, poise: IAIDO.poise, sure: true, stride: 0 });
    expect(gifts).toEqual(BLESSING_ORDER);
    expect(posture.answered).toEqual(PARRY.poise);
  });
});

describe('the rules take from the description', () => {
  const blow = (change: Partial<Blow>): Blow => ({ ...sword.blows[0], ...change });

  it('his health, before that of his arms, and his speed', () => {
    become({ health: 90, speed: 4 });
    const sim = createSim();
    sim.startRun({ seed: 3, arms: 'stone' });
    expect(sim.state.player).toMatchObject({ hp: 90 + ARMS.stone.health, maxHp: 90 + ARMS.stone.health });
    const field = new Field();
    field.run(1, { moveX: 1 });
    expect(field.state.player.vx).toBeCloseTo(4, 5);
    field.run(0.4, { dash: true, moveX: 1 });
    field.run(0.4, { moveX: 1 });
    expect(field.state.player.vx).toBeCloseTo(4, 5);
  });

  it('his three blows: how long, how far, how hard, and what becomes of whom they meet', () => {
    become({
      strength: 20,
      crit: { chance: 0, harm: 5 },
      drawn: undefined,
      forms: undefined,
      blows: [blow({ lasts: 0.3, lands: 0.5, damage: 1 }), blow({ lasts: 0.3, lands: 0.5, damage: 2, sure: true }), blow({ lasts: 1, lands: 0.2, damage: 3, range: 6, lifts: true })],
      ends: undefined,
    });
    const field = new Field();
    // Weak enough to fly, and they look at him, so nobody is struck in the back.
    const near = field.dummy('husk', 0, 1.6), far = field.dummy('husk', 0, 5.4);
    near.facing = far.facing = Math.PI;
    const began: [number, number][] = [], met: [number, number, number][] = [];
    let flew = 0;
    for (let i = 1; began.length < 4; i++) {
      Object.assign(near, { x: 0, z: 1.6, y: 0 });
      Object.assign(far, { x: 0, z: 5.4 });
      Object.assign(field.state.player, { x: 0, z: 0, facing: 0 });
      for (const event of field.tap()) {
        if (event.type === 'slash') began.push([i, event.range]);
        if (event.type === 'hit') met.push([i, event.damage, event.enemyId === near.id ? 0 : 1]);
        if (event.type === 'tossed') flew++;
      }
    }
    expect(began.map(([, range]) => range)).toEqual([SLASH.range, SLASH.range, 6, SLASH.range]);
    const [one, two, three, four] = began.map(([at]) => at);
    // A blow and the tick in which he takes breath for the next one.
    for (const [seconds, took] of [[0.3, two - one], [0.3, three - two], [1, four - three]] as const) expect(Math.abs(took - seconds / TICK)).toBeLessThanOrEqual(1);
    expect(met.map(([, damage, whom]) => [damage, whom])).toEqual([[20, 0], [200, 0], [60, 0], [60, 1]]);
    expect(met.map(([at]) => at).slice(0, 3)).toEqual([one + 9, two + 9, three + 12]);
    expect(flew).toBe(2);
  });

  it('whether he puts his weapon away at all', () => {
    const calm = () => new Field().run(3).filter(({ type }) => type === 'sheathed').length;
    expect(calm()).toBe(1);
    become({ drawn: undefined });
    expect(calm()).toBe(0);
  });

  it('what his four keys do, at the moments that it names and in their order', () => {
    const heard: string[] = [];
    const skill = (key: string) => ({ heed: () => void heard.push(`${key} heed`), strike: () => void heard.push(`${key} strike`), carry: () => (heard.push(`${key} carry`), null), arrive: () => void heard.push(`${key} arrive`), goOn: () => void heard.push(`${key} goOn`) });
    const dash = () => (heard.push('f dash'), true);
    become({ keys: { q: skill('q'), e: skill('e'), r: skill('r'), f: { ...skill('f'), dash } } });
    const field = new Field();
    const events = field.tap({ dash: true, thrust: true, volley: true, wheel: true, myriad: true, moveX: 1 });
    // The dash has become something else, and nothing that is the swordsman's has happened.
    expect(events.map(({ type }) => type)).toEqual([]);
    expect(heard).toEqual([
      ...['r heed', 'f dash', 'f heed', 'q heed', 'e heed'],
      ...['f strike', 'q strike', 'e strike', 'r strike'],
      ...['f carry', 'q carry', 'e carry', 'r carry'],
      ...['q arrive', 'e arrive', 'r arrive', 'f arrive'],
      ...['e goOn', 'r goOn', 'q goOn', 'f goOn'],
    ]);
  });

  it('that a skill carries him instead of his feet', () => {
    const carry: NonNullable<Calling['keys']['q']['carry']> = ({ state: { player } }) => {
      player.vx = 0;
      player.vz = 9;
      return 'through';
    };
    become({ keys: { ...sword.keys, q: { carry } } });
    const field = new Field();
    field.run(0.5, { moveX: 1 });
    expect(field.state.player.x).toBeCloseTo(0, 6);
    expect(field.state.player.z).toBeCloseTo(4.5, 6);
  });

  it('what a lord loses of his posture to a blow of his and to one that he answers', () => {
    const shaken = (deal: (field: Field) => void) => {
      const field = new Field();
      const lord = field.dummy('warden', 0, 2.4);
      lord.facing = Math.PI;
      const { mind } = lord;
      mind!.poise = 0;
      deal(field);
      return Math.round(mind!.poise);
    };
    const strike = (field: Field) => void field.until(() => field.state.player.slashLanded);
    expect(shaken(strike)).toBe(0);
    become({ blows: [blow({ poise: 40 }), sword.blows[1], sword.blows[2]] });
    expect(shaken(strike)).toBe(40);
  });

  it('which gifts the lotuses may bring him', () => {
    const gifts = BLESSING_ORDER.filter((id) => id !== 'swords' && id !== 'moons');
    become({ gifts });
    const seen = new Set<BlessingId>();
    for (let seed = 1; seed <= 40; seed++) {
      const field = new Field({ seed });
      field.sim.debug.offer();
      for (const { blessing } of field.state.offer!.lotuses) seen.add(blessing);
    }
    expect([...seen].sort()).toEqual([...gifts].sort());
  });
});

describe('the same seed for every calling', () => {
  /** Whoever rises on the first floors, by floor. How they are fought differs from one hand to the other. */
  function floors(seed: number, input: (sim: ReturnType<typeof createSim>, bot: Bot) => PlayerInput, last = 11) {
    const sim = createSim(), risen: Record<string, number>[] = [], omens: (string | null)[] = [], bot = new Bot(seed);
    sim.startRun({ seed, biome: 'spring', calling: 'sword' });
    sim.debug.setInvulnerable(true);
    const { state } = sim;
    for (let i = 0; i < 60 * 1200 && state.wave.number < last; i++) {
      // They fall quickly, but by his hand.
      for (const enemy of state.enemies) if (enemy.anim !== 'spawn' && enemy.anim !== 'death') enemy.hp = Math.min(enemy.hp, 5);
      sim.step(input(sim, bot));
      const floor = state.wave.number;
      for (const event of sim.drainEvents()) {
        if (event.type === 'enemySpawn') {
          const here = (risen[floor] ??= {});
          for (const name of event.trait ? [event.kind, event.trait] : [event.kind]) here[name] = (here[name] ?? 0) + 1;
        }
        if (event.type === 'waveStart') omens[floor] = state.omen?.id ?? null;
      }
    }
    return { risen, omens };
  }

  it('brings the same floors, foes, lords and omens, whoever fights them and however', () => {
    const alike = (one: ReturnType<typeof floors>, other: ReturnType<typeof floors>) => {
      expect(one.omens).toEqual(other.omens);
      for (let floor = 1; floor < 11; floor++) {
        // What a gate, a spider or a lord calls up depends on how long it lives.
        if (floor % 5 === 0) expect([one, other].map(({ risen }) => risen[floor][lordOf(4, floor)])).toEqual([1, 1]);
        else for (const kind of ['kasa', 'toad', 'brute', 'volatile', 'aegis', 'shade']) expect(one.risen[floor][kind], `${kind} of floor ${floor}`).toBe(other.risen[floor][kind]);
      }
    };
    const swordsman = floors(4, (sim, bot) => bot.decide(sim.state));
    become({ health: 200, speed: 5, strength: 30, drawn: undefined, forms: undefined, blows: [blow(0.36), blow(0.36), blow(0.5)], keys: { q: {}, e: {}, r: {}, f: {} } });
    const other = floors(4, (sim, bot) => ({ ...bot.decide(sim.state), volley: false, wheel: false }));
    alike(swordsman, other);
    expect(Object.keys(swordsman.risen[9])).toEqual(expect.arrayContaining(['kasa', 'toad', 'brute']));
    expect(omenOf(4, 1)).toBe(swordsman.omens[1]);
  });
  const blow = (lasts: number): Blow => ({ ...sword.blows[0], lasts });

  it('brings the same offers for the same draws, but for the gifts that are only his', () => {
    const offers = () =>
      Array.from({ length: 30 }, (_, i) => {
        const field = new Field({ seed: i + 1 });
        const levels = field.state.blessings;
        for (let n = 0; n < i % 4; n++) field.sim.debug.bless(BLESSING_ORDER[(i + n * 3) % BLESSING_ORDER.length]);
        field.sim.debug.offer();
        expect(Math.max(...Object.values(levels))).toBeLessThanOrEqual(MAX_BLESSING);
        return field.state.offer!.lotuses.map(({ blessing }) => blessing);
      });
    const mine = offers();
    become({ health: 200, keys: { q: {}, e: {}, r: {}, f: {} } });
    expect(offers()).toEqual(mine);
  });

  it('has a list of gifts as long as all the others, with what is shared at the same place', () => {
    for (const { gifts } of Object.values(CALLINGS)) {
      expect(gifts).toHaveLength(sword.gifts.length);
      expect(new Set(gifts).size).toBe(gifts.length);
      gifts.forEach((id, i) => sword.gifts.includes(id) && expect(sword.gifts[i]).toBe(id));
    }
  });
});
