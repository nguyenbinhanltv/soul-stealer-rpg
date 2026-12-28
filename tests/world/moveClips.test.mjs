import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { allClips } from '../../scripts/ronin/clips.mjs';
import { sealClips } from '../../scripts/transu/clips.mjs';
import { fistClips } from '../../scripts/vophu/clips.mjs';
import { clipOf, figures } from '../../src/render/worldActor';
import { frameData } from '../../src/world/moves';

const contract = JSON.parse(readFileSync(new URL('../../scripts/assets/contract.json', import.meta.url), 'utf8'));
const table = Object.entries(frameData).flatMap(([calling, moves]) =>
  Object.entries(moves).map(([pose, move]) => ({ name: calling + ' ' + pose, clips: contract[figures[calling]].clips, move })),
);
const lasting = (seconds) => Math.round(seconds * 60);

/** Clips that are still to be made. One that arrives is checked like the others from then on. */
const missing = ['ward', 'ward_out', 'quake', 'chain_thrust', 'shift', 'grand', 'unseal'];
it('has a clip for every move, except for the new ones that wait for theirs', () => {
  for (const { name, clips, move } of table) {
    if (missing.includes(move.clip) && !clips[move.clip]) expect(move.planned, name).toBe(true);
    else expect(clips, name).toHaveProperty(move.clip);
  }
});

it('is drawn with that clip', () => {
  const has = (model) => (clip) => clip in contract[model].clips;
  const own = Object.fromEntries(
    Object.entries(frameData).map(([calling, moves]) => [
      calling,
      Object.keys(moves)
        .filter((anim) => !moves[anim].planned)
        .map((anim) => anim + ' ' + clipOf({ calling, anim }, has(figures[calling]))),
    ]),
  );
  const cuts = ['slash_1 slash_1', 'slash_2 slash_2', 'slash_3 slash_3', 'slash_3n thrust', 'slash_3w whirl', 'dash dash'];
  expect(own).toEqual({ sword: [...cuts, 'cast cast'], fist: [...cuts, 'rush rush'], seal: [...cuts, 'inscribe inscribe'] });
  // While his own model is on its way he looks like the ronin, who has neither of these two.
  const ronin = (calling, anim) => clipOf({ calling, anim }, has('ronin'));
  expect([ronin('fist', 'rush'), ronin('seal', 'inscribe')]).toEqual(['thrust', 'cast']);
  expect([ronin('fist', 'slash_3n'), ronin('seal', 'slash_3w')]).toEqual(['thrust', 'whirl']);
  // Somebody from an older server says nothing about his calling.
  expect([ronin(undefined, 'slash_3w'), ronin(undefined, 'run'), ronin(undefined, 'nothing')]).toEqual(['whirl', 'run', 'idle']);
});

it('keeps every mark inside the clip', () => {
  for (const { name, clips, move } of table) {
    if (!clips[move.clip]) continue;
    const { hits, trail = [], sparks = [], sound = [], shake } = move.marks;
    const last = Math.max(...hits, ...trail, ...sparks, ...sound.map((s) => s.at), shake?.at ?? 0);
    expect(last, name).toBeLessThanOrEqual(lasting(clips[move.clip]));
  }
});

it('plays a clip in its own time, but for these', () => {
  const stretched = table
    .filter(({ clips, move }) => clips[move.clip] && lasting(clips[move.clip]) !== move.total)
    .map(({ name, clips, move }) => name + ': ' + lasting(clips[move.clip]) + ' in ' + move.total);
  expect(stretched).toEqual([
    'sword dash: 14 in 12',
    'sword cast: 27 in 18',
    // A hand that opens the wheel and lets it go. In between it plays nothing.
    'sword wheel: 27 in 420',
    'fist dash: 14 in 12',
    ...['1: 22 in 24', '2: 22 in 24', '3: 30 in 31', '3n: 30 in 31', '3w: 30 in 31'].map((cut) => 'seal slash_' + cut),
    'seal dash: 14 in 12',
  ]);
});

it('knows the clips as long as they are made', { timeout: 60000 }, () => {
  const used = (calling) => [...new Set(Object.values(frameData[calling]).map((move) => move.clip))];
  const made = { sword: allClips(used('sword')), fist: fistClips(), seal: sealClips() };
  for (const [calling, clips] of Object.entries(made))
    for (const clip of used(calling)) {
      const wanted = contract[figures[calling]].clips[clip];
      // Each calling borrows the clips it has none of from the ronin.
      const { seconds } = clips[clip] ?? (wanted ? made.sword[clip] : {});
      if (wanted) expect(Math.abs(seconds - wanted), calling + ' ' + clip).toBeLessThan(1 / 60);
      else expect(missing).toContain(clip);
    }
});
