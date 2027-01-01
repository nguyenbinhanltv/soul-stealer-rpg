import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { allClips } from '../../scripts/ronin/clips.mjs';
import { sealClips } from '../../scripts/transu/clips.mjs';
import { fistClips } from '../../scripts/vophu/clips.mjs';
import { manners, tower } from '../../src/render/actors/manners';
import { figureOf, FIGURES, rigOf } from '../../src/render/figures';
import { clipOf, stretches } from '../../src/render/worldActor';
import { downs, frameData } from '../../src/world/moves';

const contract = JSON.parse(readFileSync(new URL('../../scripts/assets/contract.json', import.meta.url), 'utf8'));
const table = Object.entries(frameData).flatMap(([calling, moves]) =>
  Object.entries(moves).map(([pose, move]) => ({ name: calling + ' ' + pose, clips: contract[figureOf(calling)].clips, move })),
);
const lasting = (seconds) => Math.round(seconds * 60);

it('has a clip for every move, except for one that is only planned', () => {
  for (const { name, clips, move } of table) if (!move.planned || clips[move.clip]) expect(clips, name).toHaveProperty(move.clip);
});

it('is drawn with that clip', () => {
  const has = (model) => (clip) => clip in contract[model].clips;
  const own = Object.fromEntries(
    Object.entries(frameData).map(([calling, moves]) => [
      calling,
      Object.keys(moves)
        .filter((anim) => !moves[anim].planned)
        .map((anim) => anim + ' ' + clipOf({ calling, anim }, has(figureOf(calling)))),
    ]),
  );
  const cuts = ['slash_1 slash_1', 'slash_2 slash_2', 'slash_3 slash_3', 'slash_3n thrust', 'slash_3w whirl', 'dash dash'];
  const ofFists = ['ward ward', 'ward_hold ward_hold', 'ward_hit ward', 'ward_out ward_out', 'quake quake', 'chain_thrust chain_thrust', 'chain_push chain_push', 'chain_whirl chain_whirl'];
  expect(own).toEqual({ sword: [...cuts, 'cast cast', 'thrust thrust', 'moon slash_2', 'moon_shut cast', 'wheel cast', 'myriad myriad', 'issen issen'], fist: [...cuts, 'rush rush', 'thunder thrust', ...ofFists], seal: [...cuts, 'inscribe inscribe', 'shift shift', 'star inscribe', 'grand grand', 'unseal unseal'] });
  // While his own model is on its way he looks like the ronin, who has none of what is theirs.
  const ronin = (calling, anim) => clipOf({ calling, anim }, has('ronin'));
  expect([ronin('fist', 'rush'), ronin('seal', 'inscribe')]).toEqual(['thrust', 'cast']);
  const standIns = { ward: 'guard', ward_hold: 'guard', ward_hit: 'guard', ward_out: 'thrust', quake: 'slash_3', chain_thrust: 'thrust', chain_push: 'thrust', chain_whirl: 'whirl' };
  for (const [anim, clip] of Object.entries(standIns)) expect(ronin('fist', anim), anim).toBe(clip);
  expect(['shift', 'grand', 'unseal'].map((anim) => ronin('seal', anim))).toEqual(['dash', 'cast', 'cast']);
  expect([ronin('fist', 'slash_3n'), ronin('seal', 'slash_3w')]).toEqual(['thrust', 'whirl']);
  // Somebody from an older server says nothing about his calling.
  expect([ronin(undefined, 'slash_3w'), ronin(undefined, 'run'), ronin(undefined, 'nothing')]).toEqual(['whirl', 'run', 'idle']);
});

it('shows that clip whichever way he is moved, the player himself as well', () => {
  for (const [calling, moves] of Object.entries(frameData))
    for (const { clip, planned } of Object.values(moves))
      if (!planned) for (const [name, { states }] of Object.entries({ tower, own: manners[rigOf(figureOf(calling))] })) expect(states, [calling, clip, name].join(' ')).toHaveProperty(clip);
});

it('keeps every mark inside the clip', () => {
  for (const { name, clips, move } of table) {
    if (!clips[move.clip]) continue;
    const { hits, trail = [], sparks = [], sound = [], shake } = move.marks;
    const last = Math.max(...hits, ...trail, ...sparks, ...sound.map((s) => s.at), shake?.at ?? 0);
    expect(last, name).toBeLessThanOrEqual(lasting(clips[move.clip]));
  }
});

it('falls, gets up and staggers in clips that last as long as the rules', () => {
  for (const file of ['bearing', 'vophu', 'transu', ...FIGURES])
    for (const [clip, { total }] of Object.entries(downs)) expect(lasting(contract[file].clips[clip]), file + ' ' + clip).toBe(total);
});

it('plays a clip in its own time, but for these', () => {
  const stretched = table
    .filter(({ clips, move }) => clips[move.clip] && lasting(clips[move.clip]) !== move.total)
    .map(({ name, clips, move }) => name + ': ' + lasting(clips[move.clip]) + ' in ' + move.total);
  expect(stretched).toEqual([
    'sword dash: 14 in 12',
    'sword cast: 27 in 18',
    // These have no clips of their own yet, see the parts below.
    'sword moon: 24 in 28',
    'sword moon_shut: 27 in 20',
    // A hand that opens the wheel and lets it go. In between it plays nothing.
    'sword wheel: 27 in 420',
    'fist dash: 14 in 12',
    'fist thunder: 30 in 24',
    // This one goes round for as long as he stands behind it, and the other is only the end of raising it.
    'fist ward_hold: 96 in 240',
    'fist ward_hit: 24 in 14',
    ...['1: 22 in 24', '2: 22 in 24', '3: 30 in 31', '3n: 30 in 31', '3w: 30 in 31'].map((cut) => 'seal slash_' + cut),
    'seal dash: 14 in 12',
  ]);
});

it('shows no more than a part of these', () => {
  const parts = table.flatMap(({ name, clips, move }) =>
    ['part', 'close'].flatMap((which) => {
      const part = move[which];
      if (!part) return [];
      expect(part.from, name).toBeGreaterThanOrEqual(0);
      expect(part.to, name).toBeGreaterThan(part.from);
      expect(part.to, name).toBeLessThanOrEqual(lasting(clips[move.clip]));
      expect(part.takes, name).toBeLessThanOrEqual(move.total);
      return [`${name} ${which}: ${part.from} to ${part.to} in ${part.takes}`];
    }),
  );
  expect(parts).toEqual([
    'sword cast part: 10 to 27 in 18',
    'sword moon part: 0 to 14 in 28',
    'sword moon_shut part: 6 to 27 in 20',
    'sword wheel part: 0 to 6 in 23',
    'sword wheel close: 6 to 27 in 21',
    'fist thunder part: 0 to 20 in 24',
    'fist ward_hit part: 8 to 24 in 14',
    'seal star part: 4 to 30 in 23',
  ]);
});

it('goes through a part from the moment the move begins, and to its hit in time where a match announces it', () => {
  const pose = (calling, anim, warn, until) => ({ calling, anim, warn, until });
  expect(stretches(pose('sword', 'cast', 0, 118), 100, 27)).toEqual([{ from: 10, to: 27, until: 118 }]);
  // The whole clip over the whole move needs no parts.
  expect(stretches(pose('sword', 'slash_1', 0, 124), 100, 24)).toEqual([]);
  expect(stretches(pose('sword', 'run', 0, 0), 100, 38)).toEqual([]);
  // The hand goes up, stays there for as long as the wheel turns, and lets it go at its end.
  const [begins, closes] = [100, 100 + 420];
  expect(stretches(pose('sword', 'wheel', 0, closes + 21), begins, 27)).toMatchObject([
    { from: 0, to: 6, until: begins + 23 },
    { from: 6, to: 6, until: closes },
    { from: 6, to: 27, until: closes + 21 },
  ]);
  // After a cut it is back up sooner, and once it lets go it only does that.
  expect(stretches(pose('sword', 'wheel', 0, closes + 21), 200, 27)[0].until - 200).toBeLessThan(12);
  expect(stretches(pose('sword', 'wheel', 0, 320), 305, 27)).toMatchObject([{ from: 6, to: 27, until: 320 }]);
  // A bout warns for longer than the wind-up of the clip lasts: the blow still lands in the frame that shows it.
  expect(stretches(pose('sword', 'slash_1', 140, 156), 100, 24)).toEqual([
    { from: 0, to: 8, until: 140 },
    { from: 8, to: 24, until: 156 },
  ]);
  expect(stretches(pose('sword', 'cast', 136, 154), 100, 27)).toEqual([
    { from: 0, to: 10, until: 136 },
    { from: 10, to: 27, until: 154 },
  ]);
});

it('knows the clips as long as they are made', { timeout: 60000 }, () => {
  const used = (calling) => [...new Set(Object.values(frameData[calling]).map((move) => move.clip))];
  const made = { sword: allClips(used('sword')), fist: fistClips(), seal: sealClips() };
  for (const [calling, clips] of Object.entries(made))
    for (const clip of used(calling)) {
      const wanted = contract[figureOf(calling)].clips[clip];
      expect(Math.abs(clips[clip]?.seconds - wanted), calling + ' ' + clip).toBeLessThan(1 / 60);
    }
});
