/** What a calling is, as far as the rules of the Tower ask: all of it is taken from its description, and the run says which one it is. */
import { afterEach, describe, expect, it } from 'vitest';
import { CALLINGS } from '../src/game/callings';
import type { Blow, Calling } from '../src/game/callings/calling';
import { sword } from '../src/game/callings/sword';
import { ARMS, BIOME_ORDER, BLESSING_ORDER, CALLING_ORDER, DIPPER, FORMS, FOX, GIFTS, IAIDO, LEVIN, MAX_BLESSING, PARRY, PLAYER, SLASH, TICK } from '../src/game/config';
import { DAILY_MARK, dailyTerms } from '../src/game/daily';
import { fireBolt } from '../src/game/hazards';
import { outcomeOf, replay } from '../src/game/replay';
import { lordOf, omenOf } from '../src/game/signs';
import { siteAt } from '../src/game/workshops/route';
import { ROLES } from '../src/game/workshops/types';
import { createSim } from '../src/game/sim';
import { openTape, recorded } from '../src/game/tape';
import type { BlessingId, PlayerInput } from '../src/game/types';
import type { Enemy, World } from '../src/game/world';
import { Bot } from './bot';
import { Field, only } from './field';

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
    expect(posture).toEqual({ answered: PARRY.poise, fire: DIPPER.poise });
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
    // And that with which he comes out of a dash, on a way without a lantern.
    field.state.player.x = 0;
    field.tap({ dash: true, moveX: 1 });
    field.until(() => field.state.player.action !== 'dash', 1, { moveX: 1 });
    expect(field.state.player.vx).toBeCloseTo(4, 5);
  });

  it('his speed as he leaps off a blade', () => {
    become({ speed: 4 });
    const field = new Field();
    field.sheathe();
    field.arm(['slash', 3]);
    const { player } = field.state;
    Object.assign(player, { x: -8, z: 0 });
    field.tap({ dash: true, dashHeld: true, moveX: 1 });
    field.until(() => player.action === 'ride', 1, { dashHeld: true, moveX: 1 });
    field.run(0.6, { dashHeld: true, moveX: 1 });
    expect(player.vx).toBeGreaterThan(5);
    field.tap({ moveX: 1 });
    expect(player.action).not.toBe('ride');
    expect(player.vx).toBeCloseTo(4, 5);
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

  it('how likely he finds an opening', () => {
    const opened = (chance: number) => {
      become({ drawn: undefined, crit: { chance, harm: 3 } });
      return Array.from({ length: 12 }, (_, i) => {
        const field = new Field({ seed: i + 1 });
        field.dummy('husk', 0, 1.8).facing = Math.PI;
        return only(field.until(() => field.state.player.slashLanded), 'hit').filter(({ crit }) => crit).length;
      });
    };
    expect(new Set(opened(1))).toEqual(new Set([1]));
    expect(new Set(opened(0))).toEqual(new Set([0]));
  });

  it('how far away he strikes at one of the foxes in the mist', () => {
    const aimed = () => {
      const field = new Field();
      field.sheathe();
      const fox = field.enemy('fox', 0, -6);
      Object.assign(fox.mind!, { rest: 0, mazeRest: 0, flitRest: 1e6 });
      field.until(() => !!field.state.fox!.maze);
      Object.assign(fox.mind!, { rest: 1e6 });
      field.run(FOX.maze.settles + TICK);
      const [{ x, z }] = field.state.fox!.maze!.dens, out = Math.hypot(x, z), gap = 4;
      Object.assign(field.state.player, { x: x * (1 - gap / out), z: z * (1 - gap / out), vx: 0, vz: 0, home: false });
      const way = Math.atan2(x, z);
      const [{ facing }] = only(field.tap({ slash: true, moveX: -Math.sin(way), moveZ: -Math.cos(way) }), 'slash');
      return Math.cos(facing - way);
    };
    // Too far: he strikes where he steers, which is away from her.
    expect(aimed()).toBeCloseTo(-1, 5);
    become({ blows: [blow({ reach: 5 }), sword.blows[1], sword.blows[2]] });
    expect(aimed()).toBeCloseTo(1, 5);
  });

  it('when he begins a blow, and whom it meets', () => {
    const met = (change: Partial<Blow>) => {
      become({ drawn: undefined, blows: [blow(change), sword.blows[1], sword.blows[2]] });
      const field = new Field();
      // He strikes at the nearer one, and the other stands beside that line.
      const near = field.dummy('husk', 1.6, 2.4), other = field.dummy('husk', 0, 4);
      const events = field.run(0.3);
      return { began: only(events, 'slash').length, met: [near, other].map(({ id }) => only(events, 'hit').some(({ enemyId }) => enemyId === id)) };
    };
    expect(met({ reach: 1 })).toEqual({ began: 0, met: [false, false] });
    expect(met({ reach: 4, range: 5 })).toEqual({ began: 1, met: [true, true] });
    expect(met({ reach: 4, range: 5, halfAngle: 0.1 })).toEqual({ began: 1, met: [true, false] });
    expect(met({ reach: 4, range: 5, halfWidth: 0.1 })).toEqual({ began: 1, met: [true, false] });
  });

  it('how it throws them, how long they reel, and the step that goes with it', () => {
    const struck = (change: Partial<Blow>) => {
      become({ drawn: undefined, blows: [blow(change), sword.blows[1], sword.blows[2]] });
      const field = new Field();
      const foe = field.dummy('husk', 0, 1.8);
      foe.facing = Math.PI;
      field.until(() => field.state.player.slashLanded);
      const { anim, animDuration } = foe;
      field.run(0.3);
      return { anim, animDuration, thrown: foe.z - 1.8 };
    };
    const still = struck({ push: 0 }), thrown = struck({ push: 9, stagger: 1.7 });
    expect(still).toMatchObject({ anim: 'hurt', thrown: 0 });
    expect(thrown).toMatchObject({ anim: 'stagger', animDuration: 1.7 });
    expect(thrown.thrown).toBeGreaterThan(0.5);

    const stepped = (stride: number) => {
      become({ drawn: undefined, blows: [blow({ stride, lasts: 0.4, lands: 0.5 }), sword.blows[1], sword.blows[2]] });
      const field = new Field();
      field.state.player.facing = 0;
      field.run(0.2, { slash: true });
      return field.state.player.z;
    };
    expect(stepped(0)).toBe(0);
    expect(stepped(6)).toBeCloseTo(6 * 0.2, 0);
  });

  it('what follows upon the third one, and what his step makes of it', () => {
    let ended = 0;
    const far = (range: number) => blow({ range });
    become({ drawn: undefined, ends: () => void ended++, forms: { fall: far(3), thrust: far(4), whirl: far(5), rise: far(6) } });
    const strike = (combo: 0 | 1 | 2, input: Partial<PlayerInput>) => {
      const field = new Field();
      // Without a mark he strikes where he steers, and no step of his leads away from it.
      field.dummy('brute', 0, 2);
      Object.assign(field.state.player, { facing: 0, comboLeft: 1, nextCombo: combo });
      const [{ range }] = only(field.tap({ slash: true, ...input }), 'slash');
      field.until(() => field.state.player.slashLanded);
      return range;
    };
    expect([strike(0, { moveX: 1 }), strike(1, { moveX: 1 }), ended]).toEqual([SLASH.range, SLASH.range, 0]);
    expect([strike(2, {}), strike(2, { moveZ: 1 }), strike(2, { moveZ: -1 }), strike(2, { moveX: 1 }), ended]).toEqual([3, 4, 5, 6, 4]);
  });

  it('whether he puts his weapon away at all, and the blow with which he takes it out', () => {
    const calm = () => {
      const field = new Field();
      const put = only(field.run(3), 'sheathed').length;
      field.dummy('husk', 0, 6);
      return { put, drawn: only(field.run(0.2), 'slash') };
    };
    expect(calm()).toEqual({ put: 1, drawn: [] });
    become({ drawn: blow({ reach: 6, range: 7, lasts: 2 }) });
    const { put, drawn } = calm();
    expect(put).toBe(1);
    expect(drawn).toMatchObject([{ drawn: true, range: 7, duration: 2 }]);
    become({ drawn: undefined });
    expect(calm().put).toBe(0);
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

  it('that a skill is asked on every tick, whether its key is down or not', () => {
    let asked = 0;
    const heed = () => void asked++;
    become({ keys: { q: { heed }, e: { heed }, r: { heed }, f: { heed } } });
    const field = new Field();
    asked = 0;
    field.run(10 * TICK);
    expect(asked).toBe(40);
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

  /** Fire of this one that comes at him from there, and is with him in so many seconds. */
  function shoot(field: Field, owner: { id: number }, seconds: number, kind: keyof typeof DIPPER.poise = 'wisp', angle = 0): void {
    const { player, projectiles } = field.state;
    const speed = 6, away = speed * seconds;
    fireBolt({ state: field.state, lastId: 9e5 + projectiles.length } as World, owner, kind, player.x + Math.sin(angle) * away, 1.15, player.z + Math.cos(angle) * away, angle + Math.PI, speed, 0.28, 9);
  }
  const postureOf = ({ mind }: Enemy) => Math.round(mind!.poise);

  it('what a lord loses of his posture to a blow of his', () => {
    const shaken = () => {
      const field = new Field();
      const lord = field.dummy('warden', 0, 2.4);
      lord.facing = Math.PI;
      field.until(() => field.state.player.slashLanded);
      return postureOf(lord);
    };
    expect(shaken()).toBe(0);
    become({ blows: [blow({ poise: 40 }), sword.blows[1], sword.blows[2]] });
    expect(shaken()).toBe(40);
  });

  it('what a lord loses to a blow that he answers, and how hard the answer is', () => {
    const answered = () => {
      const field = new Field({ seed: 3 });
      field.sheathe();
      field.state.blades.length = 0;
      const { player } = field.state;
      Object.assign(player, { x: 0, z: 0, facing: 0, home: false });
      const lord = Object.assign(field.enemy('warden', 0, 2.4), { hp: 1e7, maxHp: 1e7 });
      field.until(() => player.threatId === lord.id && player.threatIn < 0.1 && lord.attack === 'cleave', 30);
      const before = postureOf(lord), mul = player.damageMul;
      const events = field.tap({ slash: true });
      events.push(...field.until(() => player.action === 'parry', 1));
      expect(only(events, 'parry')).toMatchObject([{ attack: 'cleave' }]);
      return { posture: postureOf(lord) - before, damage: only(events, 'hit')[0].damage / mul };
    };
    const his = answered();
    expect(his.posture).toBe(PARRY.poise.cleave);
    expect(his.damage).toBeCloseTo(SLASH.damage * SLASH.critMul * PARRY.damage, 0);
    become({ strength: 40, crit: { chance: 0, harm: 5 }, posture: { ...sword.posture, answered: { cleave: 17 } } });
    const other = answered();
    expect(other.posture).toBe(17);
    expect(other.damage).toBeCloseTo(40 * 5 * PARRY.damage, 0);
    // One that is not in his list costs a lord nothing.
    become({ posture: { ...sword.posture, answered: {} } });
    expect(answered().posture).toBe(0);
  });

  it('what a lord loses to his own fire when it comes back, and how hard that is', () => {
    const returned = (kind: keyof typeof DIPPER.poise) => {
      const field = new Field();
      const lord = field.dummy('warden', 0, 7);
      shoot(field, lord, 0.35, kind);
      field.tap({ slash: true });
      const mul = field.state.player.damageMul;
      field.until(() => field.state.returned.length > 0);
      const [{ damage, source }] = only(field.until(() => field.state.returned.length === 0), 'hit');
      expect(source).toBe('turned');
      return { posture: postureOf(lord), damage: damage / mul };
    };
    const his = returned('lantern');
    expect(his.posture).toBe(DIPPER.poise.lantern);
    expect(his.damage).toBeCloseTo(SLASH.damage * SLASH.critMul * DIPPER.damage.lantern, 0);
    become({ strength: 40, crit: { chance: 0, harm: 5 }, posture: { ...sword.posture, fire: { wisp: 21, lantern: 32, skull: 43, foxfire: 54 } } });
    const other = returned('lantern');
    expect(other.posture).toBe(32);
    expect(other.damage).toBeCloseTo(40 * 5 * DIPPER.damage.lantern, 0);
    expect((['wisp', 'skull', 'foxfire'] as const).map((kind) => returned(kind).posture)).toEqual([21, 43, 54]);
  });

  it('which fire each of his blows turns', () => {
    const narrow = blow({ turns: { range: 2.6, halfAngle: 0.2 } }), wide = blow({ turns: { range: 5, halfAngle: 1.3 } });
    become({ drawn: undefined, forms: undefined, blows: [narrow, wide, narrow] });
    const turned = (combo: 0 | 1 | 2) => {
      const field = new Field();
      const foe = field.dummy('husk', 0, 9);
      Object.assign(field.state.player, { facing: 0, comboLeft: 1, nextCombo: combo });
      // One in front of him, one from the side, and one that is still far away.
      shoot(field, foe, 0.3);
      shoot(field, foe, 0.36, 'wisp', 0.9);
      shoot(field, foe, 0.8);
      field.tap({ slash: true });
      return only(field.until(() => field.state.player.slashLanded), 'boltTurned').map(({ count }) => count);
    };
    expect([turned(0), turned(1), turned(2)]).toEqual([[1], [3], [1]]);
  });

  it('how hard lightning is that comes out of his blow or out of his blades', () => {
    become({ strength: 40, crit: { chance: 0, harm: 5 }, drawn: undefined, blows: [blow({ sure: true }), sword.blows[1], sword.blows[2]] });
    const field = new Field();
    field.sim.debug.bless('thunder');
    const near = field.dummy('husk', 0, 1.8);
    field.dummy('husk', 0, 5);
    near.facing = Math.PI;
    const mul = field.state.player.damageMul;
    const [bolt] = only(field.until(() => field.state.player.slashLanded), 'hit').filter(({ source }) => source === 'thunder');
    expect(bolt.damage / mul).toBeCloseTo(40 * 5 * GIFTS.thunder.share, 0);

    const other = new Field();
    other.sheathe();
    other.arm(['slash', 1]);
    other.dummy('husk', 0, 5);
    other.state.laden = 1;
    const calm = other.state.player.damageMul;
    other.tap({ volley: true });
    const [leap] = only(other.run(2), 'hit').filter(({ source }) => source === 'levin');
    expect(leap.damage / calm).toBeCloseTo(40 * 5 * LEVIN.share, 0);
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
  function floors(seed: number, input: (sim: ReturnType<typeof createSim>, bot: Bot) => PlayerInput, pondOnly: boolean, last = 11) {
    const sim = createSim(), risen: Record<string, number>[] = [], omens: (string | null)[] = [], bot = new Bot(seed);
    sim.startRun({ seed, biome: 'spring', calling: 'sword', pondOnly });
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
          const actor = state.enemies.find((e) => e.id === event.enemyId);
          const foe = actor?.workshopRole ?? event.kind;
          for (const name of event.trait ? [foe, event.trait] : [foe]) here[name] = (here[name] ?? 0) + 1;
          if (actor?.workshopElite) here.elite = (here.elite ?? 0) + 1;
        }
        if (event.type === 'waveStart') omens[floor] = state.omen?.id ?? null;
      }
    }
    return { risen, omens };
  }

  it.each([false, true])('brings the same floors, foes, lords and omens however they fight (pond only %s)', (pondOnly) => {
    const alike = (one: ReturnType<typeof floors>, other: ReturnType<typeof floors>) => {
      expect(one.omens).toEqual(other.omens);
      for (let floor = 1; floor < 11; floor++) {
        // What a gate, a spider or a lord calls up depends on how long it lives.
        const site = !pondOnly && siteAt(4, floor);
        if (site) {
          const [first, second, boss] = ROLES[site];
          for (const name of [first, second, 'elite', boss]) expect(one.risen[floor][name]).toBe(other.risen[floor][name]);
          if (floor === 10) expect(one.risen[floor][boss]).toBe(1);
        } else if (floor % 5 === 0) expect([one, other].map(({ risen }) => risen[floor][lordOf(4, floor)])).toEqual([1, 1]);
        else for (const kind of ['kasa', 'toad', 'brute', 'volatile', 'aegis', 'shade']) expect(one.risen[floor][kind], `${kind} of floor ${floor}`).toBe(other.risen[floor][kind]);
      }
    };
    const swordsman = floors(4, (sim, bot) => bot.decide(sim.state), pondOnly);
    become({ health: 200, speed: 5, strength: 30, drawn: undefined, forms: undefined, blows: [blow(0.36), blow(0.36), blow(0.5)], keys: { q: {}, e: {}, r: {}, f: {} } });
    const other = floors(4, (sim, bot) => ({ ...bot.decide(sim.state), volley: false, wheel: false }), pondOnly);
    alike(swordsman, other);
    const site = !pondOnly && siteAt(4, 9);
    const expected = site ? [...ROLES[site].slice(0, 2), 'elite'] : ['kasa', 'toad', 'brute'];
    expect(Object.keys(swordsman.risen[9])).toEqual(expect.arrayContaining(expected));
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
