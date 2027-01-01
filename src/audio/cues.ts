/** Which sound answers each event of the simulation. */
import { flags } from '../flags';
import { BIOME_ORDER, isBoss, LANTERNS } from '../game/config';
import { clamp } from '../game/math';
import { STAGES } from '../game/sealTable';
import type { AttackId, BiomeId, BladeArchetype, CallingId, CutForm, DamageSource, GameEvent, LordKind, SimState, TelegraphState } from '../game/types';
import * as fist from '../world/crafts/fist';
import * as seal from '../world/crafts/seal';
import type { Heard } from '../world/frames';
import { STRUCK, type SoundName } from './sounds';

export interface Cue {
  sound: SoundName;
  /** Multiplies the pitch and the speed. */
  rate?: number;
  /** Multiplies the level. */
  gain?: number;
  /** Where it happened; left out for sounds that belong to no place. */
  x?: number;
  /** Seconds to wait before it. */
  after?: number;
}

/** He asks for a skill that he cannot use yet: a dull knock on wood, lower than any stroke of the music. */
export const BARRED: Readonly<Cue> = { sound: 'rim', rate: 0.5, gain: 2.6 };

/** Semitones above the root. Each has the fifth, so fanfares fit all four. */
export const SCALES: Record<BiomeId, readonly number[]> = {
  spring: [0, 2, 5, 7, 9],
  summer: [0, 2, 4, 7, 9],
  autumn: [0, 1, 5, 7, 8],
  winter: [0, 2, 3, 7, 8],
};

/** Pitch of a step of the scale relative to the root. Steps past the last one continue an octave higher. */
export function pitchOf(biome: BiomeId, step: number): number {
  const scale = SCALES[biome];
  const octave = Math.floor(step / scale.length);
  return 2 ** (octave + scale[step - octave * scale.length] / 12);
}

/** Heavy attacks are heard coming. The light ones are frequent and quick, and only seen. */
const WARNINGS: Partial<Record<AttackId, SoundName>> = { rush: 'warn', pounce: 'warn', croak: 'warn', grasp: 'warn', exhale: 'warn', slam: 'warn', cleave: 'warn', leap: 'warn', barrage: 'warn', summon: 'chimes', art: 'warn', cut: 'warn', iai: 'warn', swarm: 'chimes', reap: 'recall', bite: 'warn', breach: 'warn', coil: 'warn', jets: 'warn', palm: 'warn', dig: 'warn', sweep: 'warn', clap: 'warn', gnaw: 'warn', spit: 'warn', lash: 'warn', fires: 'warn', veil: 'chimes' };
/** What is drawn on the ground is heard as well: a ring to leave, a strip to step off, a fan to go round, and shots, which nothing marks. */
const TELLS: Partial<Record<AttackId, SoundName>> = {
  slam: 'quake', leap: 'quake', palm: 'quake', dig: 'quake', gnaw: 'quake', pounce: 'quake', croak: 'quake', grasp: 'quake', coil: 'quake',
  rush: 'draft', iai: 'draft', breach: 'draft', bite: 'draft', jets: 'draft', clap: 'draft', exhale: 'draft',
  cleave: 'steel', cut: 'steel', sweep: 'steel', lash: 'steel',
  barrage: 'embers', spit: 'embers', fires: 'embers',
};
/** What is drawn by something other than a foe who winds up, or by one who has wound up already, is heard from the moment it is drawn. */
const DRAWN: Record<TelegraphState['shape'], SoundName> = { circle: 'quake', line: 'draft', sector: 'steel' };
const LATE: ReadonlySet<AttackId> = new Set<AttackId>(['art', 'jets']);
/** How loud a bolt or a spear is that does not come down on him. */
const ASTRAY = 0.5;
/** No voice is drawn out further than this. For a longer one it waits. */
const SLOWEST = 0.6;
const swell = (seconds: number) => clamp(STRUCK / seconds, SLOWEST, 2);

/** The voice of a mark on the ground that no event tells of, loudest when it strikes. Null if it has one already, or is a light one. */
export function cueForMark({ ownerId, shape, x, z, radius, time, duration }: TelegraphState, { omen, ordeal, army, enemies, player }: Readonly<SimState>): Cue | null {
  const left = duration - time, rate = swell(left), after = Math.max(0, left - STRUCK / SLOWEST);
  const sky = ownerId === ordeal?.ownerId || (omen?.id === 'storm' && ownerId === omen.ownerId);
  if (sky || ownerId === army?.id)
    return { sound: sky ? 'charge' : 'quake', rate, after, gain: Math.hypot(x - player.x, z - player.z) < radius + 0.5 ? 1 : ASTRAY, x };
  const attack = enemies.find(({ id }) => id === ownerId)?.attack;
  return attack && LATE.has(attack) ? { sound: DRAWN[shape], rate, after, x } : null;
}

/** Seconds the warning takes to swell. A quicker attack sounds higher and more urgent. */
const SWELL = 0.55;
/** How much louder a heavy attack is that nobody can see, and how loud a light one, which is silent otherwise. */
const UNSEEN = { heavy: 1.7, light: 0.8 };

const STRIKES: Partial<Record<AttackId, Omit<Cue, 'x'>>> = {
  rush: { sound: 'whirl', rate: 0.75, gain: 1.5 },
  tongue: { sound: 'slash', rate: 0.7, gain: 1.2 },
  pounce: { sound: 'dash', rate: 0.7, gain: 1.2 },
  croak: { sound: 'roar', rate: 1.25, gain: 0.8 },
  grasp: { sound: 'dash', rate: 0.45, gain: 1.3 },
  // Two wings of oak hit the posts.
  exhale: { sound: 'boom', rate: 0.85, gain: 1.2 },
  cleave: { sound: 'heavySlash', rate: 0.6, gain: 1.6 },
  leap: { sound: 'heavySlash', rate: 0.75, gain: 1.3 },
  roar: { sound: 'roar' },
  cut: { sound: 'heavySlash', rate: 1.15, gain: 1.2 },
  evade: { sound: 'dash', rate: 0.8 },
  bite: { sound: 'heavySlash', rate: 0.7, gain: 1.4 },
  breach: { sound: 'roar', rate: 1.35, gain: 0.8 },
  coil: { sound: 'whirl', rate: 0.55, gain: 1.5 },
  // Bone through stone, an arm as long as a boat, teeth that meet.
  dig: { sound: 'frost', rate: 0.9, gain: 0.7 },
  sweep: { sound: 'heavySlash', rate: 0.45, gain: 1.8 },
  clap: { sound: 'frost', rate: 0.62, gain: 0.9 },
  gnaw: { sound: 'catch', rate: 0.38, gain: 1.6 },
  flit: { sound: 'dash', rate: 1.15, gain: 0.9 },
};

/** They come from all over the pond at once. */
const ART_STRIKES: Record<BiomeId, Cue> = { spring: { sound: 'bloom' }, summer: { sound: 'flurry', rate: 0.7, gain: 1.2 }, autumn: { sound: 'flurry' }, winter: { sound: 'frost' } };

/** A soul comes loose with a deep bell, paper rips, stone cracks. The second one is for the climax. Octaves and fourths, so the bells in them stay in tune. */
const COUNTER_CUES: Record<BladeArchetype, readonly [Cue, Cue]> = {
  slash: [{ sound: 'dodge', rate: 0.5, gain: 0.6 }, { sound: 'dodge', rate: 0.5, gain: 0.6 }],
  pierce: [{ sound: 'slash', rate: 1.8, gain: 1.3 }, { sound: 'ash', rate: 1.9, gain: 1.2 }],
  crush: [{ sound: 'frost', rate: 0.75, gain: 0.6 }, { sound: 'frost', rate: 0.5, gain: 1.4 }],
};

/** A gong under water, thunder overhead, a mountain that breaks open. */
const RELIC_CUES: Record<BladeArchetype, Cue> = {
  slash: { sound: 'still', rate: 1.35, gain: 0.7 },
  pierce: { sound: 'boom', rate: 0.72, gain: 1 },
  crush: { sound: 'frost', rate: 0.5, gain: 1.3 },
};

const RISES: Record<LordKind, Cue> = {
  warden: { sound: 'roar', rate: 0.74, gain: 0.8 },
  rival: { sound: 'dash', rate: 0.5, gain: 1.5 },
  dragon: { sound: 'roar', rate: 1.3, gain: 0.7 },
  giant: { sound: 'roar', rate: 0.56, gain: 0.9 },
  fox: { sound: 'kindled', rate: 0.6, gain: 1.2 },
};

/** What bare hands strike with, and what a circle does. */
const FISTS: ReadonlySet<DamageSource> = new Set<DamageSource>(['katana', 'rush', 'burst', 'quake', 'chain']);
const CIRCLES: ReadonlySet<DamageSource> = new Set<DamageSource>(['circle', 'grand', 'unseal']);
/** How high the three blows of whoever has no blade sound. A brush is lighter than a fist. */
const RATES: Partial<Record<CallingId, readonly [number, number, number]>> = { fist: [1, 1.12, 0.86], seal: [1.45, 1.6, 1.25] };

/** The third cut by its form: down, through, round and up. */
const THIRD_CUES: Record<CutForm, Cue> = {
  fall: { sound: 'heavySlash' },
  thrust: { sound: 'pierce', rate: 0.72, gain: 1.5 },
  whirl: { sound: 'heavySlash', rate: 0.84, gain: 1.05 },
  rise: { sound: 'heavySlash', rate: 1.28 },
};

/** A circle that closes is heard with all it has, and its beats one after the other so much softer. Lightning cracks where wind blows and stone breaks. */
const BEAT = 0.45;
function beaten(stage: number, family: BladeArchetype): Heard | undefined {
  const [begins, closes] = seal.skills.inscribe.marks.sound;
  if (stage === STAGES.inscribe.begins) return begins;
  if (stage === STAGES.inscribe.gone) return undefined;
  const gain = stage === STAGES.inscribe.beats ? BEAT : undefined;
  return family === 'pierce' ? { ...closes, name: 'bolt', gain } : { ...closes, gain };
}
/** What a skill is heard by in the open world, at the same moments. */
function moved({ skill, stage, family, x }: Extract<GameEvent, { type: 'act' }>): Cue | null {
  const sound = skill === 'rush' ? fist.skills.rush.marks.sound[stage] : skill === 'inscribe' ? beaten(stage, family) : seal.isWork(skill) ? seal.heard(skill, stage, family) : fist.heard(skill, stage);
  if (!sound) return null;
  const { gain, name, rate }: Heard = sound;
  return { sound: name, rate, gain, x };
}

/** `unseen`: it happens beyond the edge of the picture. `calling`: of whoever plays. `lands`: seconds until the mark of a wind-up strikes, which for a leap is later than its end. */
export function cueFor(event: GameEvent, unseen = false, calling: CallingId = 'sword', lands = 0): Cue | null {
  const rates = RATES[calling];
  switch (event.type) {
    case 'act':
      return moved(event);
    // His own strength grows, as a blade would.
    case 'force':
      return { sound: 'gain', x: event.x };
    case 'blowsFull':
      return { sound: 'brim' };
    case 'slash':
      if (rates) return { sound: 'slash', rate: rates[event.combo], x: event.x };
      if (event.drawn) return { sound: 'heavySlash', rate: 1.45, gain: 1.15, x: event.x };
      if (event.combo === 2) return { ...THIRD_CUES[event.form], x: event.x };
      return { sound: 'slash', rate: event.combo ? 1.12 : 1, x: event.x };
    // Each one that a wave takes along sounds deeper.
    case 'collide':
      return event.otherId ? { sound: 'boom', rate: 2.1 - 0.25 * event.count, gain: 0.45 + 0.1 * event.count, x: event.x } : { sound: 'boom', rate: 1.45, gain: 0.8, x: event.x };
    case 'landed':
      return { sound: 'dash', rate: 0.55, gain: 0.7, x: event.x };
    case 'hit':
      // A shield rings instead of giving way.
      if (event.warded) return { sound: 'catch', rate: 0.6, gain: 0.8, x: event.x };
      if (event.technique) return {
        sound: event.technique === 'flank' ? 'cut' : 'crit', gain: .92,
        rate: event.technique === 'backstab' ? .78 : 1.15, x: event.x,
      };
      // Two bodies that meet have a sound of their own.
      if (event.source === 'hurl') return null;
      if (event.source === 'parry') return { sound: 'boom', rate: 2, gain: 0.5, x: event.x };
      if (event.source === 'issen') return { sound: 'crescent', rate: 0.8, gain: 1.1, x: event.x };
      if (event.crit) return { sound: 'crit', x: event.x };
      if (calling === 'fist' && FISTS.has(event.source)) return { sound: 'fist', x: event.x };
      if (CIRCLES.has(event.source)) return { sound: 'cut', gain: 0.5, x: event.x };
      return event.source === 'pierce' ? { sound: 'pierce', x: event.x } : { sound: 'cut', gain: event.source === 'katana' || event.source === 'thrust' ? 1 : event.source === 'wheel' || event.source === 'myriad' ? 0.5 : 0.75, x: event.x };
    case 'counter':
      return { ...COUNTER_CUES[event.family][event.climax ? 1 : 0], x: event.x };
    case 'kill': {
      if (event.kind === 'gate') return { sound: 'gong', rate: 0.6, gain: 1.5, x: event.x };
      const heavy = event.trait !== null || event.kind === 'brute';
      return { sound: 'ash', rate: heavy ? 0.62 : event.kind === 'wisp' ? 1.3 : 1, gain: heavy ? 1.4 : 1, x: event.x };
    }
    case 'enemySpawn':
      if (event.kind === 'gate') return { sound: 'gong', rate: 0.85, gain: 1, x: event.x };
      if (event.kind === 'spider' && !event.trait) return { sound: 'dash', rate: 0.75, gain: 0.5, x: event.x };
      return event.trait ? { sound: 'roar', rate: 1.7, gain: 0.35, x: event.x } : null;
    case 'wardBreak':
      return { sound: 'frost', rate: 1.35, gain: 0.8, x: event.x };
    case 'core':
      return flags.overhead ? { sound: 'quake', rate: swell(event.duration), x: event.x } : { sound: 'warn', rate: SWELL / event.duration, x: event.x };
    case 'slip':
      return { sound: 'dash', rate: 0.6, gain: 1.2, x: event.x };
    case 'devour':
      return { sound: 'soul' };
    // The sound of a soul, an octave down: that one was not for him.
    case 'swallow':
      return { sound: 'soul', rate: 0.5, gain: 1.6, x: event.x };
    case 'claim':
      return { sound: 'soul', rate: 0.4, gain: 1.4, x: event.x };
    case 'spill':
      return { sound: 'brim', rate: 0.75, gain: 1.1, x: event.x };
    case 'edgeFull':
      return { sound: 'brim' };
    case 'crescent':
      return { sound: 'crescent', x: event.x };
    case 'boltTurned':
      return { sound: 'catch', rate: event.perfect ? 1.7 : 1.35, gain: 1.5, x: event.x };
    // Steel on steel, never twice at the same pitch in a row.
    case 'guard':
      return { sound: 'slash', rate: 1.6, gain: 0.45, x: event.x };
    case 'parry':
      return { sound: 'catch', rate: event.perfect ? 2.55 : event.side ? 2.3 : 2.05, gain: 1.8, x: event.x };
    case 'returnEnd':
      return event.hit ? { sound: 'boom', rate: 1.8, gain: 0.5, x: event.x } : null;
    case 'bladeGained':
      return { sound: 'gain' };
    case 'bladeMerged':
      return { sound: 'merge', rate: 1 + (event.tier - 2) * 0.04 };
    case 'awaken':
      return event.first ? { sound: 'triumph', rate: 1.25, gain: 0.7 } : { sound: 'rank', rate: 0.8, gain: 0.8 };
    case 'relic':
      return { ...RELIC_CUES[event.family], x: event.x };
    case 'lock':
      return event.enemyId ? { sound: 'lock' } : null;
    case 'volleyLaunch':
      return { sound: 'volley' };
    // Each mark a step higher than the last.
    case 'mark':
      return { sound: 'lock', rate: 1 + event.order * 0.12, gain: 1.2 };
    case 'loosed':
      return event.count > 0 ? { sound: 'volley', rate: 1.2 } : null;
    case 'bladeLaunch':
      return { sound: 'launch', rate: event.archetype === 'crush' ? 0.7 : event.archetype === 'pierce' ? 1.25 : 1 };
    case 'bladeImpact':
      return event.archetype === 'crush' ? { sound: 'boom', x: event.x } : { sound: 'catch', rate: 0.7, x: event.x };
    case 'recallStart':
      return { sound: 'recall' };
    case 'bladeReturn':
      return { sound: 'catch' };
    case 'recallCleave':
      return { sound: 'cleave' };
    case 'formation':
      return { sound: 'volley', rate: 1.45, gain: 0.7 };
    case 'bellRing':
      return { sound: 'gong', rate: 1.9, gain: 0.8 };
    case 'bellReady':
      return { sound: 'kindled', rate: 0.67, gain: 0.6 };
    // Hollow wood: a knock where a blade goes through, a crack where a foe breaks it, and leaves that rush down.
    case 'bambooRise':
      return { sound: 'dash', rate: 1.7, gain: 0.3, x: event.x };
    case 'bambooCut':
      return event.by === 'cut' ? { sound: 'rim', rate: 0.62, gain: 4, x: event.x } : { sound: 'frost', rate: event.by === 'foe' ? 1.7 : 2, gain: 0.55, x: event.x };
    case 'bambooFall':
      return { sound: 'ash', rate: event.count > 0 ? 1.15 : 1.4, gain: event.count > 0 ? 1.1 : 0.7, x: event.x };
    case 'bambooSpring':
      return { sound: 'volley', rate: 1.6, gain: 0.8, x: event.x };
    // The drum on its deck is heard before it is seen. A lantern tears, and what was in it breathes out; the last one is answered by a bell.
    case 'ferryCome':
      return { sound: 'gong', rate: 0.42, gain: 0.8, x: event.x };
    case 'lampCut':
      return event.left > 0 ? { sound: 'soul', rate: 0.62, gain: 1.5, x: event.x } : { sound: 'kindled', rate: 0.75, gain: 1.1, x: event.x };
    case 'poleLift':
      return { sound: 'frost', rate: 0.6, gain: 0.6, x: event.x };
    case 'poleStrike':
      return { sound: 'boom', rate: 1.4, gain: 0.6, x: event.x };
    // Ice cracks low and dull, closes with a creak, and rings like glass when somebody bursts in it.
    case 'iceBreak':
      return { sound: 'frost', rate: 0.72, gain: 0.8, x: event.x };
    case 'iced':
      return { sound: 'frost', rate: 1.5, gain: 0.7, x: event.x };
    case 'iceBurst':
      return { sound: 'frost', rate: 1.15, gain: 1.2, x: event.x };
    // The wind itself is in Soundscape.ts. A whirl hisses as he sends it off, and dies away.
    case 'whirlRuns':
      return { sound: 'whirl', rate: 0.8, gain: 1.4, x: event.x };
    case 'whirlSpent':
      return { sound: 'ash', rate: 0.7, gain: 0.5, x: event.x };
    case 'chilled':
      return { sound: 'frost', rate: 1.25, gain: 1, x: event.x };
    // Drums from the far side; the mallet is drawn back with a breath, and the gong is lower than any bell of this pond.
    case 'armyCome':
      return { sound: 'boom', rate: 0.5, gain: 1.1, x: event.x };
    case 'gongLift':
      return { sound: 'frost', rate: 0.45, gain: 0.9, x: event.x };
    case 'gongSound':
      return { sound: 'gong', rate: 0.5, gain: 1.7, x: event.x };
    case 'gazeHeld':
      return { sound: 'soul', rate: 0.5, gain: 1.2, x: event.x };
    case 'armyRoused':
      return { sound: 'roar', rate: 1.5, gain: 0.7, x: event.x };
    case 'spearThrow':
      return { sound: 'dash', rate: 0.8, gain: 0.7, x: event.from.x };
    case 'spearFall':
      return { sound: 'boom', rate: 1.7, gain: 0.55, x: event.x };
    case 'armyBow':
      return { sound: 'kindled', rate: 0.6, gain: 1.2, x: event.x };
    // Silk is drawn out, a blade rings dully as it sticks, and a web gives with a rip; the last one drops without a sound.
    case 'webSpun':
      return { sound: 'dash', rate: 1.7, gain: 0.6, x: event.x };
    case 'snared':
      return { sound: 'catch', rate: 0.8, gain: 0.7, x: event.x };
    case 'webTorn':
      return event.by === 'steel' || event.by === 'weight' ? { sound: 'slash', rate: 1.8, gain: 1.1, x: event.x } : event.by === 'age' ? null : { sound: 'ash', rate: 1.9, gain: 0.7, x: event.x };
    case 'webbed':
      return { sound: 'dodge', rate: 0.55, gain: 0.7, x: event.x };
    // Nine tails crack like whips. In the mist there is only a bell that rings backwards; a shadow tears like paper, and she herself cries out.
    case 'lash':
      return { sound: 'heavySlash', rate: 1.35, gain: 1.1, x: event.x };
    case 'mazeRise':
      return { sound: 'still', rate: 1.15, gain: 0.9 };
    case 'denLeap':
      return { sound: 'dash', rate: 0.85, gain: 1.3, x: event.x };
    case 'shadeCut':
      return { sound: 'ash', rate: 1.7, gain: 1.1, x: event.x };
    case 'shadeBurst':
      return { sound: 'boom', rate: 1.2, gain: 1.1, x: event.x };
    case 'foxFound':
      return { sound: 'roar', rate: 1.65, gain: 0.9, x: event.x };
    case 'tailLost':
      return { sound: 'soul', rate: 0.75, gain: 1.6, x: event.x };
    // The deepest of them all, and a dull knock when it has no voice.
    case 'toll':
      return event.full ? { sound: 'gong', rate: 0.56, gain: 1.5, x: event.x } : { sound: 'catch', rate: 0.42, gain: 0.9, x: event.x };
    case 'tollReady':
      return { sound: 'kindled', rate: 0.5, gain: 0.55, x: event.x };
    case 'wheelReady':
      return { sound: 'kindled' };
    case 'wheelForm':
      return { sound: 'wheel' };
    case 'wheelTurn':
      return { sound: 'whirl' };
    case 'wheelRelease':
      return { sound: 'cleave', rate: 1.25 };
    case 'dash':
      return { sound: 'dash' };
    // The breath of a volley, and underneath it the water that he leaves.
    case 'rideStart':
      return { sound: 'volley', rate: 0.72, gain: 1.1, x: event.x };
    case 'rideEnd':
      return event.shoots ? { sound: 'launch', rate: 0.62, gain: 1.5, x: event.x } : { sound: 'dash', rate: 0.8, x: event.x };
    // Wings over the pond; then it is on him, and a bell answers if it has saved the ronin a blow.
    case 'craneCome':
      return { sound: 'whirl', rate: 0.7, gain: 0.9, x: event.x };
    case 'craneStoop':
      return { sound: 'volley', rate: 1.5, gain: event.guards ? 0.8 : 0.45 };
    case 'craneStrike':
      return { sound: 'catch', rate: event.guards ? 1.35 : 1.1, gain: event.guards ? 0.9 : 0.5, x: event.x };
    case 'issen':
      return { sound: 'heavySlash', rate: 1.6, gain: 1.1, x: event.x };
    // A breath drawn in, and the point of the sword.
    case 'thrust':
      return { sound: 'recall', rate: 2.6, gain: 0.35, x: event.x };
    case 'thrustLeave':
      return { sound: 'pierce', rate: 0.72, x: event.x };
    // The lords who serve him are heard before they strike: stone wakes, a breath of ink, the call of the dragon, a field of bones that gets up, and nine fires that are lit.
    case 'guardRise':
      return { ...RISES[event.kind], x: event.x };
    case 'guardPass':
      return { sound: 'heavySlash', rate: 1.5 + 0.09 * event.count, gain: 0.7, x: event.x };
    case 'guardStrike':
      if (event.kind === 'fox') return { sound: 'bolt', rate: 1.35, gain: 1.1, x: event.x };
      return event.kind === 'dragon' ? { sound: 'boom', rate: 1.7, gain: 0.5, x: event.x } : event.kind === 'rival' ? { sound: 'catch', rate: 1.55, gain: 1.3, x: event.x } : { sound: 'boom', rate: event.kind === 'giant' ? 0.5 : 0.62, gain: 1.5, x: event.x };
    case 'guardTaken':
      return { sound: 'soul', rate: 0.36, gain: 1.5, x: event.x };
    // A lord goes down; then for a moment there is nothing to be heard but the bell that is tolled for him.
    case 'kneel':
      return { sound: 'gong', rate: 0.6, gain: 0.9, x: event.x };
    case 'lastStroke':
      return { sound: 'still', rate: 0.6, gain: 1.4 };
    // Blood off the blade; then the guard clicks home, softly.
    case 'sheathe':
      return { sound: 'slash', rate: 0.8, gain: 0.3, x: event.x };
    case 'sheathed':
      return { sound: 'catch', rate: 1.9, gain: 0.55, x: event.x };
    // The guard clicks home.
    case 'issenLand':
      return { sound: 'catch', rate: 1.7, gain: 1.1 };
    // A bell under the pond; it tolls when he calls, and everything that sank there answers.
    case 'intentReady':
      return { sound: 'still', rate: 1.5, gain: 0.8 };
    case 'myriad':
      return { sound: 'gong', rate: 0.75, gain: 1.1 };
    case 'myriadRise':
      return { sound: 'flurry', rate: 0.8, gain: 1.2 };
    case 'myriadGather':
      return { sound: 'recall', rate: 0.6, gain: 1.4 };
    case 'myriadFall':
      return { sound: 'boom', rate: 0.6, gain: 1.7, x: event.x };
    case 'dodge':
      return { sound: 'dodge' };
    case 'still':
      return { sound: 'still' };
    case 'playerHit':
      return { sound: 'hurt' };
    // The more, the fuller.
    case 'playerHeal':
      return flags.mends ? { sound: 'mend', gain: clamp(0.55 + event.amount / 60, 0.55, 1.2) } : null;
    case 'playerDeath':
      return { sound: 'death' };
    case 'autoSlash':
      return { sound: 'toggle', rate: event.enabled ? 1 : 0.75 };
    case 'enemyWindup': {
      // What he cannot see he has to hear, the light ones as well.
      const tell = flags.tells && !(flags.overhead && LATE.has(event.attack)) ? TELLS[event.attack] : undefined, sound = tell ?? WARNINGS[event.attack] ?? (unseen ? 'warn' : undefined);
      if (!sound) return null;
      // A tell rises for as long as they wind up, so whoever listens knows when.
      const rate = tell ? swell(Math.max(event.duration, lands)) : sound === 'warn' ? clamp(SWELL / event.duration, 0.6, 1.6) : 0.5;
      const cue: Cue = { sound, rate, x: event.x };
      return unseen ? { ...cue, gain: WARNINGS[event.attack] ? UNSEEN.heavy : UNSEEN.light } : cue;
    }
    case 'enemyAttack': {
      const strike = STRIKES[event.attack];
      return strike ? { ...strike, x: event.x } : null;
    }
    case 'rivalCut':
      return event.shadow ? { sound: 'heavySlash', rate: 1.35, gain: 1.1, x: event.x } : { sound: 'crescent', rate: 1.25, gain: 0.8, x: event.x };
    case 'fangLaunch':
      return { sound: 'launch', rate: 0.8, gain: 1.2, x: event.x };
    case 'fangLand':
      return { sound: 'catch', rate: 0.6, x: event.x };
    case 'fangRecall':
      return { sound: 'cleave', rate: 1.15, x: event.x };
    // A cold hand on a drum, and the breath he gets back.
    case 'seized':
      return { sound: 'boom', rate: 1.6, gain: 0.9, x: event.x };
    case 'drain':
      return { sound: 'hurt', rate: 0.7, gain: 0.6, x: event.x };
    case 'freed':
      return event.torn ? { sound: 'cleave', rate: 1.4, gain: 0.9, x: event.x } : { sound: 'dash', rate: 0.7, x: event.x };
    case 'dredge':
      return { sound: 'dash', rate: 0.55, gain: 1.3, x: event.x };
    case 'splash':
      return { sound: 'dash', rate: event.up ? 0.5 : 0.62, gain: 0.9 * event.size, x: event.x };
    case 'jet':
      return { sound: 'crescent', rate: 0.72, gain: 0.8, x: event.x };
    case 'billow':
      return { sound: 'wave', rate: 0.62, gain: 1.2, x: event.x };
    case 'crash':
      return { sound: 'boom', rate: 1.45, gain: 0.8, x: event.x };
    // Bones that shoot up out of the ground, close, and fall over once nobody holds them.
    case 'cageRise':
      return { sound: 'frost', rate: 0.68, gain: 1, x: event.x };
    case 'cageShut':
      return { sound: 'boom', rate: 0.6, gain: 1.4, x: event.x };
    case 'cageFall':
      return { sound: 'ash', rate: 0.7, gain: 1.1, x: event.x };
    case 'shoot':
      return { sound: 'bolt', x: event.x };
    case 'groundImpact':
      // Whoever breaks it with a skill has a sound for that already.
      if (rates && !event.hostile) return null;
      return { sound: 'boom', rate: event.hostile ? 0.85 : 1, x: event.x };
    case 'artDraw':
      // His sword goes into the ground. The figures themselves are heard as marks.
      if (event.round) return flags.overhead ? null : { sound: 'warn', rate: 0.6, gain: 0.7, x: event.x };
      return { sound: 'boom', rate: 0.7, gain: 1.2, x: event.x };
    case 'artStrike':
      return ART_STRIKES[event.season];
    case 'waveStart':
      return event.boss ? null : { sound: 'wave' };
    case 'waveClear':
      return { sound: 'clear' };
    case 'duelWon':
      // The fall of a boss has a sound of its own.
      return isBoss(event) ? null : { sound: 'clear', rate: event.unscathed ? 1.12 : 1 };
    case 'bossSpawn':
      return { sound: 'gong' };
    case 'bossPhase':
      return { sound: 'roar', rate: 0.8, gain: 1.3 };
    case 'bossDefeated':
      return { sound: 'triumph' };
    case 'rankUp':
      return { sound: 'rank' };
    case 'offer':
      return { sound: 'chimes', rate: 1.25 };
    case 'blessing':
      return { sound: 'rank', rate: 1.2, gain: 0.8 };
    case 'sworn':
      return { sound: 'roar', rate: 0.62, gain: 0.9 };
    case 'bond':
      return { sound: 'chimes', rate: 0.8, gain: 1.1 };
    case 'mailStruck':
      return { sound: 'catch', rate: event.left > 0 ? 1.35 : 0.8 };
    case 'thunder':
      // What an awakened sword calls down has a voice of its own.
      return event.divine ? null : { sound: 'crit', rate: 0.62, gain: 0.8, x: event.x };
    case 'skyfall':
      return { sound: 'boom', rate: 0.6, gain: 1.35, x: event.x };
    // Steel that rings with it.
    case 'boltCaught':
      return { sound: 'boom', rate: event.great ? 0.72 : 0.95, gain: 1.4, x: event.x };
    case 'ordeal':
      return { sound: 'roar', rate: 0.45, gain: 0.8 };
    case 'ordealPassed':
      return event.flawless ? { sound: 'triumph', rate: 0.85, gain: 0.8 } : { sound: 'chimes', rate: 0.75 };
    case 'lightMoves':
      return { sound: 'kindled', rate: 0.75, gain: 0.8, x: LANTERNS[event.to].x };
    case 'biome':
      return { sound: 'chimes', rate: [1, 1.25, 0.75, 1.5][BIOME_ORDER.indexOf(event.biome)] };
    default:
      return null;
  }
}
