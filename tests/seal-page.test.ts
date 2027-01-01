/** What the page makes of a run of the master of seals: her keys, her buttons and words, what is fetched for her, and what is heard and felt of her circles. */
import { beforeAll, describe, expect, it } from 'vitest';
import { cueFor } from '../src/audio/cues';
import { SOUNDS } from '../src/audio/sounds';
import { AssetScheduler, comesWith } from '../src/engine/AssetScheduler';
import { HANDS, codesOf, keymapOf } from '../src/engine/commands';
import { Feeling } from '../src/engine/feel';
import { canEnd, craftIn, feelOf, refusalOf, skillsIn } from '../src/engine/fighters';
import { CALLINGS } from '../src/game/callings';
import { BONDS, OATH_ORDER, TICK } from '../src/game/config';
import { lordOf } from '../src/game/signs';
import { createSim } from '../src/game/sim';
import { SEAL, STAGES } from '../src/game/sealTable';
import type { BondId, CallingId, GameEvent, LordKind } from '../src/game/types';
import { load, speakers } from '../src/i18n';
import english from '../src/i18n/en';
import vietnamese from '../src/i18n/vi';
import { figureOf, reflectionOf } from '../src/render/figures';
import { looks } from '../src/ui/crafts';
import { halvesOf } from '../src/ui/format';
import { Hints, inWords } from '../src/ui/notices';
import { voiced } from '../src/ui/voice';
import { heard, isWork, skills } from '../src/world/crafts/seal';
import { SealBot } from './bot';
import { Field, only } from './field';

beforeAll(() => Promise.all([load('en'), load('vi')]));

/** A fight of hers in which nothing happens by itself. */
function ring(): Field {
  const field = new Field();
  field.sim.startRun({ seed: 1, biome: 'spring', calling: 'seal' });
  field.state.wave.timer = Number.MAX_SAFE_INTEGER;
  field.sheathe();
  Object.assign(field.state.player, { x: 0, z: 0, px: 0, pz: 0, facing: 0 });
  field.sim.drainEvents();
  return field;
}
/** Everything that happens in so many seconds of hers, played by a bot. */
function fight(seed: number, seconds: number, wave = 6): GameEvent[] {
  const field = new Field({ seed, waves: true });
  field.sim.startRun({ seed, calling: 'seal' });
  field.sim.debug.gotoWave(wave);
  field.sim.debug.setInvulnerable(true);
  const bot = new SealBot(seed);
  return Array.from({ length: seconds * 60 }, () => field.tap(bot.decide(field.state))).flat();
}
const played = fight(6, 120);
const acts = only(played, 'act');

describe('her keys and her buttons', () => {
  it('are where the open world has them, and nothing is for blades', () => {
    const map = keymapOf({ keys: {} }, HANDS.seal);
    expect((['q', 'e', 'r', 'f'] as const).map((slot) => codesOf(map, slot)[0])).toEqual(['KeyQ', 'KeyE', 'KeyR', 'KeyF']);
    for (const id of ['myriad', 'formation']) expect(map.offered).not.toContain(id);
  });

  it('say what each skill still rests or lacks', () => {
    const field = ring();
    const told = () => Object.fromEntries(skillsIn(field.state, craftIn(field.state)).map(({ slot, id, ready, lacks }) => [slot, [id, ready === 1, lacks]]));
    expect(told()).toMatchObject({ q: ['star', true, undefined], e: ['inscribe', true, undefined], r: ['grand', false, 'circle'], f: ['unseal', false, 'circle'] });
    field.tap({ volley: true });
    field.run(SEAL.circle.lasts * TICK);
    expect(refusalOf(field.state, 'e')).toBe('rest');
    expect(told()).toMatchObject({ q: ['star', true, undefined], e: ['inscribe', false, undefined], f: ['unseal', true, undefined] });
    expect(craftIn(field.state)!.circles![0]).toMatchObject({ radius: SEAL.circle.radius });
    // Too far from it to have a hold on it.
    Object.assign(field.state.player, { x: 9, z: 9 });
    Object.assign(field.state.seal!.circle!, { x: -9, z: -9 });
    expect(told()).toMatchObject({ q: ['star', true, undefined], f: ['unseal', false, 'away'] });
    expect(canEnd(field.state)).toBe(false);
  });

  it('have a sign, a name and a reason for all that can happen', () => {
    const { reasons, shares, skills: faces, slots, undoes } = looks.seal;
    const say = speakers.vi;
    for (const face of Object.values(faces)) for (const line of [face!.name, face!.short, face!.says]) expect(say(line)).not.toBe('');
    for (const why of ['circle', 'away', 'shut', 'beats'] as const) expect(say(reasons[why]!)).not.toBe('');
    expect(say(reasons.circle!)).toBe('Chưa có trận');
    expect(say(reasons.away!)).toBe('Trận quá xa');
    expect(say(reasons.shut!)).toContain('Không tới được');
    for (const slot of HANDS.seal.slots) expect(say(slots[slot]!)).not.toBe('');
    expect(shares!.r!({ charge: 50 })).toBe(0.5);
    expect(Object.values(undoes!).flat().every((line) => say(line) !== '')).toBe(true);
  });
});

describe('her words', () => {
  it('take the place of a line that is there, in both languages', () => {
    for (const { notices, fight, controls, gifts } of [english, vietnamese])
      for (const lines of [notices, fight, controls, gifts] as Record<string, unknown>[]) for (const key of Object.keys(lines)) if (key.endsWith('_seal')) expect(lines, key).toHaveProperty(key.slice(0, -5));
  });

  it('name every skill she has asked for when her run is gone through again, and what it means beside it', () => {
    const asked = ['thrust', 'volley', 'wheel', 'chain', 'slash'] as const;
    const words = (locale: 'en' | 'vi') => asked.map((act) => voiced(speakers[locale], 'seal')(`run.${act}`));
    expect(words('en')).toEqual(['Điểm Tinh', 'Bày Trận', 'Đại Trận', 'Khai Trận', 'draw']);
    expect(words('vi')).toEqual(['Điểm Tinh', 'Bày Trận', 'Đại Trận', 'Khai Trận', 'vẽ phù']);
    for (const face of Object.values(looks.seal.skills)) {
      expect(halvesOf(speakers.en(face!.name)).every(Boolean), face!.name).toBe(true);
      expect(halvesOf(speakers.vi(face!.name))[1], face!.name).toBe('');
    }
  });

  it('never speak of a blade or of fists', () => {
    const t = voiced(speakers.en, 'seal');
    const hints = new Hints();
    hints.clear('seal');
    const others = /blade|sword|thrust|volley|parry|reeling|fist|punch|Nhất Thiểm|Phản Kiếm|Liên Hoàn|Địa Chấn/i;
    for (const id of ['turned', 'forms', 'fire', 'last', 'guard', 'wind', 'whirl', 'grove', 'ferry', 'dredge', 'spider', 'web', 'armyGong', 'armyBows', 'blows', 'burns'] as const) {
      const notice = hints.give(id)!;
      const says = [notice.title, notice.sub].map((line) => inWords(t, line)).join(' ');
      expect(says, id).not.toMatch(others);
      expect(says.trim(), id).not.toBe('');
    }
    for (const line of ['ordeal', 'storm'] as const) expect(t(`notices.${line}`), line).not.toMatch(others);
    for (const id of ['bolt', 'ride', 'point', 'formations', 'issen', 'drawn'] as const) expect(hints.give(id), id).toBeNull();
  });

  it('tell her what she is offered without a cut or a punch in it, in both languages', () => {
    const { gifts } = CALLINGS.seal;
    const bonds = (Object.keys(BONDS) as BondId[]).filter((id) => BONDS[id].pair.every((gift) => gifts.includes(gift)));
    expect(bonds).toContain('crossing');
    const lines = [...gifts.flatMap((id) => [`gifts.${id}First`, `gifts.${id}Again`] as const), ...bonds.map((id) => `gifts.${id}` as const), ...OATH_ORDER.map((id) => `gifts.${id}Gives` as const)];
    for (const [locale, other] of [['en', /cut|blade|sword|slash|fist|punch/i], ['vi', /chém|kiếm|đấm|quyền/i]] as const) {
      const t = voiced(speakers[locale], 'seal');
      for (const line of lines) {
        expect(t(line), line).not.toBe('');
        expect(t(line), line).not.toMatch(other);
      }
    }
  });
});

describe('what is fetched for her', () => {
  const SECOND = 6;
  const before = (calling: CallingId, kind: LordKind) => {
    const seed = Array.from({ length: 60 }, (_, i) => i + 1).find((n) => lordOf(n, SECOND) === kind)!;
    const sim = createSim();
    sim.startRun({ seed, calling });
    sim.state.wave.number = SECOND;
    return sim;
  };

  it('is her own figure, and the ronin only when his reflection is the next lord', () => {
    const plan = (kind: LordKind) => new AssetScheduler(figureOf('seal')).next(before('seal', kind).state);
    expect(plan('rival')).toBe(reflectionOf('seal'));
    expect(plan('dragon')).not.toBe(reflectionOf('seal'));
    const other = new AssetScheduler(figureOf('fist'));
    expect(other.needed(before('seal', 'dragon').state)).toBe(figureOf('seal'));
    for (const name of ['seal effects', `${figureOf('seal')} figure`]) expect(comesWith(name, figureOf('seal'))).toBe(true);
  });
});

describe('what is heard of her', () => {
  it('every skill sounds as in the open world, at the same moments', () => {
    expect(new Set(acts.map(({ skill }) => skill)).size).toBe(4);
    for (const act of acts) {
      if (!isWork(act.skill)) continue;
      const wanted = heard(act.skill, act.stage, act.family);
      expect(cueFor(act, false, 'seal'), `${act.skill} ${act.stage}`).toEqual(wanted ? { sound: wanted.name, rate: wanted.rate, gain: wanted.gain, x: act.x } : null);
    }
  });

  it('a circle is heard as it closes, more softly with every beat, and not when it goes', () => {
    const at = (stage: number) => acts.find((act) => act.skill === 'inscribe' && act.stage === stage)!;
    const { begins, closes, beats, gone } = STAGES.inscribe;
    expect(cueFor(at(begins), false, 'seal')).toMatchObject({ sound: skills.inscribe.marks.sound[0].name });
    expect(cueFor(at(closes), false, 'seal')!.gain ?? 1).toBeGreaterThan(cueFor(at(beats), false, 'seal')!.gain!);
    expect(cueFor(at(gone), false, 'seal')).toBeNull();
  });

  it('a whole fight of hers has only known sounds at sane pitches', () => {
    for (const event of played) {
      const cue = cueFor(event, false, 'seal');
      if (!cue) continue;
      expect(SOUNDS).toHaveProperty(cue.sound);
      expect(cue.rate ?? 1).toBeGreaterThan(0.4);
      expect(cue.rate ?? 1).toBeLessThan(2.6);
    }
  });
});

describe('what is felt of her', () => {
  const act = (skill: 'grand' | 'unseal', stage: number, left: number): GameEvent => ({ type: 'act', skill, stage, x: 0, z: 0, toX: 0, toZ: 4, facing: 0, family: 'slash', count: 0, circle: { id: 1, radius: 3, left } }) as GameEvent;

  it('the view steps back from Đại Trận, and the ground shakes by as much as was left of the circle', () => {
    const feeling = new Feeling((act) => feelOf('seal', act));
    expect(feeling.of(act('grand', STAGES.grand.strikes, 4))!.back![0]).toBe(0.08);
    const shakes = [1, 8].map((left) => feeling.of(act('unseal', STAGES.unseal.bursts, left))!.shake!);
    expect(shakes[1]).toBeGreaterThan(shakes[0]);
  });

  it('every number is one the camera and the clock can take', () => {
    const feeling = new Feeling((act) => feelOf('seal', act));
    for (const event of played) {
      const feel = feeling.of(event);
      for (const value of [feel?.shake ?? 0, feel?.stop ?? 0, ...(feel?.kick ?? []), ...(feel?.back ?? [])]) expect(Number.isFinite(value)).toBe(true);
      expect(feel?.shake ?? 0).toBeLessThanOrEqual(1);
    }
  });
});
