// Render sound effects directly from the web DSP.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { it } from 'vitest';
import { cueFor, pitchOf } from '../../../src/audio/cues';
import { RATE } from '../../../src/audio/dsp';
import { soundOf } from '../../../src/audio/sounds';

function pcm(samples) {
  const wav = Buffer.alloc(44 + samples.length * 2);
  wav.write('RIFF');
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(RATE * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; ++i) {
    const sample = samples[i];
    assert(Number.isFinite(sample) && Math.abs(sample) <= 1);
    const value = Math.round(32767 * sample);
    wav.writeInt16LE(value, 44 + 2 * i);
    assert(Math.abs(sample - wav.readInt16LE(44 + 2 * i) / 32767) <= 0.500001 / 32767);
  }
  return wav;
}

// One-shot effects only. Sound buffers shared with the pond bank are
// verified against that bank before the Editor imports new samples.
function springEvents() {
  const events = {};
  for (const name of ['edgeFull', 'crescent', 'bladeGained', 'recallCleave', 'bambooRise', 'bambooSpring',
    'tollReady', 'wheelReady', 'wheelForm', 'wheelTurn', 'wheelRelease', 'rideStart', 'intentReady', 'shoot',
    'formation', 'bellRing', 'bellReady', 'myriad', 'myriadRise', 'myriadGather', 'myriadFall',
    'groundImpact', 'waveStart', 'waveClear', 'rankUp', 'offer', 'blessing', 'thunder', 'skyfall', 'ordeal'])
    events[name] = { type: name };
  for (const by of ['body', 'foe', 'cut']) events['bamboo_' + by] = { type: 'bambooCut', by };
  for (const flag of [false, true]) {
    events[flag ? 'perfectTurn' : 'boltTurned'] = { type: 'boltTurned', perfect: flag };
    events[flag ? 'bambooHits' : 'bambooFall'] = { type: 'bambooFall', count: +flag };
    events[flag ? 'fullToll' : 'toll'] = { type: 'toll', full: flag };
    events[flag ? 'rideDart' : 'rideEnd'] = { type: 'rideEnd', shoots: flag };
    events[flag ? 'flawless' : 'ordealPassed'] = { type: 'ordealPassed', flawless: flag };
    for (const family of ['slash', 'pierce', 'crush'])
      events['counter_' + family + '_' + Number(flag)] = { type: 'counter', family, climax: flag };
  }
  Object.assign(events, {
    killWisp: { type: 'kill', kind: 'wisp', trait: null }, hitWheel: { type: 'hit', source: 'wheel' },
    boltHidden: { type: 'enemyWindup', attack: 'bolt', duration: 0.8 },
    returnedHit: { type: 'returnEnd', hit: true },
    merge2: { type: 'bladeMerged', tier: 2 }, merge3: { type: 'bladeMerged', tier: 3 },
  });
  return events;
}

function pondEvents() {
  const events = {};
  for (const name of ['dash', 'guard', 'dodge', 'still', 'playerHit', 'playerDeath', 'devour', 'sheathe', 'sheathed',
    'volleyLaunch', 'recallStart', 'bladeReturn', 'landed']) events[name] = { type: name };
  for (const source of ['katana', 'parry', 'slash', 'pierce', 'recall']) events['hit_' + source] = { type: 'hit', source };
  for (const form of ['fall', 'thrust', 'whirl', 'rise']) events[form] = { type: 'slash', form, combo: 2 };
  for (const archetype of ['slash', 'pierce']) events['launch_' + archetype] = { type: 'bladeLaunch', archetype };
  Object.assign(events, {
    first: { type: 'slash', combo: 0 }, second: { type: 'slash', combo: 1 }, draw: { type: 'slash', drawn: true },
    parry_1: { type: 'parry', side: 0 }, parry_2: { type: 'parry', side: 1 },
    hit_crit: { type: 'hit', source: 'katana', crit: true }, kill: { type: 'kill', kind: 'husk', trait: null },
    lock: { type: 'lock', enemyId: 3 }, counter: { type: 'counter', family: 'slash', climax: false },
    impact: { type: 'bladeImpact', archetype: 'pierce' }, collision: { type: 'collide', otherId: 4, count: 1 },
    wall: { type: 'collide', otherId: 0 }, offscreen: { type: 'enemyWindup', attack: 'claw', duration: 0.5 + 0.06 },
    autoOn: { type: 'autoSlash', enabled: true }, autoOff: { type: 'autoSlash', enabled: false },
    parry_best: { type: 'parry', perfect: true, side: 1 },
    counter_pierce: { type: 'counter', family: 'pierce', climax: false },
  });
  return events;
}

it('resolves pond cues and preserves web effect samples at 44.1 kHz', () => {
  const events = pondEvents();
  for (const [archetype, rate] of [['slash', 1], ['pierce', 1.25], ['crush', 0.7]]) {
    assert.deepEqual(cueFor({ type: 'bladeLaunch', bladeId: 82, archetype }), { sound: 'launch', rate });
    assert.deepEqual(cueFor({ type: 'bladeImpact', archetype, x: 4 }),
      archetype === 'crush' ? { sound: 'boom', x: 4 } : { sound: 'catch', x: 4, rate: 0.7 });
  }
  assert.equal(cueFor(events.offscreen, false), null);
  assert.equal(cueFor({ type: 'enemyAttack', attack: 'claw' }), null);
  assert.equal(cueFor({ type: 'hit', source: 'hurl' }), null);
  render(events, false);
});

it('matches spring warnings, gifts and contact variants against web cues', () => {
  assert.equal(cueFor({ type: 'enemyWindup', attack: 'bolt', duration: 0.8 }, false), null);
  assert.equal(cueFor({ type: 'returnEnd', hit: false }), null);
  render(springEvents(), true);
});

function render(events, spring) {
  const cues = {}, effects = {}, files = new Map();
  for (const [key, event] of Object.entries(events)) {
    const cue = cueFor(event, key === 'offscreen' || key === 'boltHidden');
    assert.ok(cue, key);
    const { sound, gain = 1, rate = 1 } = cue;
    assert.ok(/^[a-zA-Z]+$/.test(sound) && rate > 0 && gain > 0);
    cues[key] = { sound, gain, rate, local: Object.hasOwn(cue, 'x') };
    if (effects[sound]) continue;
    const spec = soundOf(sound);
    const samples = spec.build();
    assert(samples.length > 0 && samples.some(v => v > 0.01));
    assert.deepEqual(samples, spec.build(), sound + ' must use deterministic effect noise');
    const data = pcm(samples);
    files.set('HK_' + sound + '.wav', data);
    effects[sound] = { count: samples.length, gain: spec.gain, rest: spec.rest, vary: spec.vary, echo: spec.echo, vital: !!spec.vital,
      sha256: createHash('sha256').update(data).digest('hex') };
  }
  assert.equal(RATE, 44100);
  assert.equal(Object.keys(cues).length, spring ? 55 : 41);
  assert.equal(files.size, spring ? 32 : 20);
  assert.equal(Object.values(effects).reduce((n, item) => n + item.count, 0), spring ? 1828386 : 638568);
  if (process.env.HK_EFFECTS && spring === (process.env.HK_SPRING_EFFECTS === '1')) {
    const folder = resolve(process.env.HK_EFFECTS);
    assert(folder.startsWith(resolve(spring ? 'artifacts/ue5/u09' : 'artifacts/ue5/u06') + (process.platform === 'win32' ? '\\' : '/')));
    assert(!existsSync(folder));
    mkdirSync(folder);
    for (const [name, data] of files) writeFileSync(join(folder, name), data, { flag: 'wx' });
    const souls = Array.from({ length: 13 }, (_, i) => pitchOf('spring', i));
    writeFileSync(join(folder, 'Cues.json'), JSON.stringify({ rate: RATE, cues, effects, souls }) + '\n', { flag: 'wx' });
    console.log('Pond', Object.keys(cues).length, 'cues', files.size, 'effects',
      Object.values(effects).reduce((n, item) => n + item.count, 0), 'samples');
  }
}
