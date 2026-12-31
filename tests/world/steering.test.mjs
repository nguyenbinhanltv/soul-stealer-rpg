/** One's own fighter between the stick and the answer of the region, as the view draws him from a real region over a net that is late. */
import { expect, it, vi } from 'vitest';
import { between, Blind, drawn, TURNED, Turning, turns } from '../../scripts/verify/world-motion-blind.mjs';
import { gather, modules, Stage } from '../../scripts/verify/world-motion-stage.mjs';
import { key } from '../../src/world/protocol';
import { assetsOf, FIGURES } from '../figures';

// Half of the game is loaded here, which no limit of a test should have to wait for.
vi.stubGlobal('window', new EventTarget());
const G = await gather((file) => import(/* @vite-ignore */ '../..' + file), { ...modules, ...drawn });
const assets = await assetsOf(...FIGURES);
/** Goes through a script picture by picture. */
function play({ footwork = true, fps = 60, seconds, ...rest }, look) {
  const page = new Blind(G, assets, footwork);
  const stage = new Stage(G, page, rest);
  for (let i = 0; i < seconds * fps; i++) if (stage.step(1 / fps)) look(page.view.actors.get('me'), stage, page.view);
  stage.close();
}
const DEGREE = Math.PI / 180;

it.each(Object.entries(turns(key.slash)))('turns him round in one go with %s, before the region has answered', (_, script) => {
  for (const [calling, delay, footwork] of [['sword', 75, true], ['fist', 20, true], ['seal', 75, true], ['sword', 75, false]]) {
    const turn = new Turning();
    const name = `${calling}, ${delay} ms away, footwork ${footwork}`;
    play({ callings: [calling], script, seconds: TURNED, delay, footwork }, ({ actor }, { second }) => turn.look(actor.body.model, second));
    expect(Math.abs(turn.way), name).toBeGreaterThan(178 * DEGREE);
    expect(turn.back, name).toBeLessThan(2 * DEGREE);
  }
});

it('foretells a cut the way in which the region will throw it', () => {
  const script = turns(key.slash)['a tap and a blow'];
  const seen = [];
  play({ callings: ['sword'], script, seconds: TURNED }, (_, { link, now }, { motion }) => {
    const self = link.actors.get('me');
    const pose = motion.advance(0, now, { x: 0, z: 0 }, link.frame, self);
    if (pose.anim.startsWith('slash')) seen.push({ foretold: pose !== self, face: pose.face });
  });
  expect(seen.some(({ foretold }) => foretold)).toBe(true);
  expect(seen.some(({ foretold }) => !foretold)).toBe(true);
  for (const { face } of seen) expect(Math.abs(between(face, -Math.PI / 2))).toBeLessThan(DEGREE);
});

it.each([['walk', 0.16, 144], ['run', 0.5, 165], ['run', 1, 165], ['walk', 0.2, 60], ['run', 1, 30]])('lets him %s while the stick is held at %f, and stand once it is let go, with %i pictures a second', (gait, x, fps) => {
  const shown = [];
  const script = (t) => (t > 0.3 && t < 1.7 ? { x } : {});
  play({ callings: ['sword'], script, fps, seconds: 2.4, jitter: 30 }, ({ actor }) => {
    const { torso } = actor.figure;
    if (torso !== shown.at(-1)) shown.push(torso);
  });
  expect(shown).toEqual(['idle', gait, 'idle']);
});
